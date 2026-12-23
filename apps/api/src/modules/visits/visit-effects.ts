import {
  customerActions,
  type DatabaseExecutor,
  leadActivities,
  leads,
  projectActivities,
  projectTasks,
  readBusinessSetting,
  serviceRequests,
  type visits,
} from '@oneohm/database';
import { clockString, isOpenLeadStage, parseClock, slotHalf } from '@oneohm/domain';
import { todayIn } from '@oneohm/shared';
import { and, desc, eq, inArray, like } from 'drizzle-orm';
import { recordAudit } from '../../common/audit';
import { currentCalendar } from '../../common/calendar';
import { logLead, setLeadNextAction } from '../crm/lead-history';

export type VisitRow = typeof visits.$inferSelect;

/** One line where the team reads it (project log, lead timeline) and one audit row. */
export async function logVisit(
  tx: DatabaseExecutor,
  visit: Pick<VisitRow, 'id' | 'projectId' | 'leadId' | 'taskId' | 'serviceRequestId'>,
  userId: string | null,
  audit: string,
  message: string,
  data: Record<string, unknown> = {},
): Promise<void> {
  if (visit.projectId)
    await tx.insert(projectActivities).values({
      projectId: visit.projectId,
      taskId: visit.taskId,
      kind: 'visit',
      message,
      userId,
      data: { visitId: visit.id, ...data },
    });
  else if (visit.leadId) await logLead(tx, visit.leadId, userId, 'visit', message, true);
  await recordAudit(tx, userId, audit, 'visit', visit.id, {
    ...data,
    ...(visit.serviceRequestId ? { serviceRequestId: visit.serviceRequestId } : {}),
  });
  // A service request's history is its audit rows: the visit shows there too, not on the visit alone.
  if (visit.serviceRequestId)
    await recordAudit(tx, userId, audit, 'service_request', visit.serviceRequestId, {
      ...data,
      visitId: visit.id,
      message,
    });
}

/** The task's planned dates follow the confirmed visit: it starts that day and is not due before it. */
export async function followTaskDates(tx: DatabaseExecutor, taskId: string, day: string) {
  const [task] = await tx
    .select({ due: projectTasks.dueDate, status: projectTasks.status })
    .from(projectTasks)
    .where(eq(projectTasks.id, taskId));
  if (!task || task.status === 'completed') return;
  await tx
    .update(projectTasks)
    .set({
      startDate: day,
      dueDate: task.due < day ? day : task.due,
      updatedAt: new Date(),
    })
    .where(eq(projectTasks.id, taskId));
}

/** The service request's own visit day mirrors the open visit, so no screen shows two dates. */
export async function mirrorServiceDay(
  tx: DatabaseExecutor,
  serviceRequestId: string,
  day: string | null,
) {
  await tx
    .update(serviceRequests)
    .set({ visitOn: day, updatedAt: new Date() })
    .where(eq(serviceRequests.id, serviceRequestId));
}

/**
 * The time a survey visit is the lead's next action: its own start time when it has one, else the
 * first visit time of that half of the day in Settings → Visits & bookings.
 */
async function surveyTime(
  tx: DatabaseExecutor,
  slot: 'morning' | 'afternoon',
  startMin: number | null,
): Promise<string> {
  if (startMin !== null) return clockString(startMin);
  const { slotStarts } = await readBusinessSetting(tx, 'visits');
  const first = slotStarts.find((text) => slotHalf(parseClock(text)) === slot);
  return first ?? (slot === 'morning' ? '10:00' : '14:00');
}

const SURVEY_MOVE = 'Moved to Survey scheduled (visit booked).';
const SURVEY_PLAN = 'Site survey';

/** True when the lead's next action is the one a booked survey set, not a plan made by hand. */
export const isSurveyPlan = (note: string | null): boolean =>
  note?.startsWith(SURVEY_PLAN) ?? false;

/** A survey picked or confirmed on a lead: the lead is "Survey scheduled" with that day as its next action. */
export async function surveyOnLead(
  tx: DatabaseExecutor,
  leadId: string,
  userId: string | null,
  day: string,
  slot: 'morning' | 'afternoon',
  startMin: number | null = null,
) {
  const [lead] = await tx.select({ stage: leads.stage }).from(leads).where(eq(leads.id, leadId));
  if (!lead) return;
  const early = lead.stage === 'new' || lead.stage === 'contacted';
  await tx
    .update(leads)
    .set({
      ...(early ? { stage: 'survey_scheduled' as const } : {}),
      nextActionOn: day,
      nextActionTime: await surveyTime(tx, slot, startMin),
      nextActionNote: `${SURVEY_PLAN} (${slot})`,
      updatedAt: new Date(),
    })
    .where(eq(leads.id, leadId));
  if (early)
    await logLead(tx, leadId, userId, 'stage_change', `${SURVEY_MOVE} Was: ${lead.stage}.`);
}

/** Closes (or cancels) the visit asks of this visit's target that are still waiting. */
export async function settleVisitActions(
  tx: DatabaseExecutor,
  visit: Pick<VisitRow, 'customerId' | 'taskId' | 'serviceRequestId' | 'leadId' | 'kind'>,
  to: 'closed' | 'cancelled',
  types: ('visit_pick' | 'presence')[] = ['visit_pick', 'presence'],
  from: ('open' | 'received')[] = ['open', 'received'],
) {
  // A lead's visit has no customer (and so no customer actions) until the lead is converted.
  if (!visit.customerId) return;
  const target = visit.taskId ? eq(customerActions.taskId, visit.taskId) : undefined;
  const rows = await tx
    .select({ id: customerActions.id, payload: customerActions.payload })
    .from(customerActions)
    .where(
      and(
        eq(customerActions.customerId, visit.customerId),
        inArray(customerActions.type, types),
        inArray(customerActions.status, from),
        target,
      ),
    );
  const mine = rows.filter((row) =>
    visit.taskId
      ? true
      : visit.serviceRequestId
        ? row.payload.serviceRequestId === visit.serviceRequestId
        : row.payload.leadId === visit.leadId && row.payload.visitKind === visit.kind,
  );
  if (mine.length === 0) return;
  const now = new Date();
  await tx
    .update(customerActions)
    .set(
      to === 'closed'
        ? { status: 'closed', closedAt: now, updatedAt: now }
        : { status: 'cancelled', cancelledAt: now, updatedAt: now },
    )
    .where(
      inArray(
        customerActions.id,
        mine.map((row) => row.id),
      ),
    );
}

/**
 * A cancelled survey: a lead the visit moved to "Survey scheduled" goes back to the stage it was
 * in. The next action the visit set becomes "book a new time", today: an open lead always has a
 * follow-up day, or it would drop out of its owner's list. A plan made by hand is left alone.
 */
export async function revertSurveyOnLead(
  tx: DatabaseExecutor,
  leadId: string,
  userId: string | null,
) {
  const [lead] = await tx
    .select({ stage: leads.stage, note: leads.nextActionNote })
    .from(leads)
    .where(eq(leads.id, leadId));
  if (!lead || !isOpenLeadStage(lead.stage)) return;
  if (lead.stage === 'survey_scheduled') await backFromSurvey(tx, leadId, userId);
  if (isSurveyPlan(lead.note))
    await setLeadNextAction(tx, leadId, userId, {
      on: todayIn(currentCalendar().timeZone),
      note: 'Site visit cancelled — book a new time',
    });
}

/** Back to the stage the lead was in before the visit moved it; one set by hand stays. */
async function backFromSurvey(tx: DatabaseExecutor, leadId: string, userId: string | null) {
  const [moved] = await tx
    .select({ note: leadActivities.note })
    .from(leadActivities)
    .where(and(eq(leadActivities.leadId, leadId), like(leadActivities.note, `${SURVEY_MOVE}%`)))
    .orderBy(desc(leadActivities.createdAt))
    .limit(1);
  const was = /Was: (\w+)\./.exec(moved?.note ?? '')?.[1];
  if (was !== 'new' && was !== 'contacted') return;
  await tx.update(leads).set({ stage: was, updatedAt: new Date() }).where(eq(leads.id, leadId));
  await logLead(
    tx,
    leadId,
    userId,
    'stage_change',
    `Back to ${was}: the survey visit was cancelled.`,
  );
}
