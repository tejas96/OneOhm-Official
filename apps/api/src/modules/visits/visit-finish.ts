import { type DatabaseExecutor, leads, visits } from '@oneohm/database';
import { VISIT_NOT_NEEDED } from '@oneohm/domain';
import { todayIn } from '@oneohm/shared';
import { eq } from 'drizzle-orm';
import { currentCalendar } from '../../common/calendar';
import { isSurveyPlan, logVisit, settleVisitActions, type VisitRow } from './visit-effects';
import { visitWhen as say } from './visit-when';

/**
 * The visit happened. `keepPlan` leaves a follow-up someone set by hand on the lead: the one
 * they chose in the same step as logging the visit.
 */
export async function finishVisit(
  tx: DatabaseExecutor,
  row: VisitRow,
  userId: string | null,
  title: string,
  { keepPlan = false }: { readonly keepPlan?: boolean } = {},
): Promise<VisitRow> {
  const now = new Date();
  const [updated] = await tx
    .update(visits)
    .set({ status: 'done', doneAt: now, updatedAt: now })
    .where(eq(visits.id, row.id))
    .returning();
  await settleVisitActions(tx, row, 'closed', ['presence', 'visit_pick']);
  if (row.leadId && row.kind === 'survey' && !row.taskId && !row.serviceRequestId)
    await quotationNext(tx, row.leadId, keepPlan, now);
  await logVisit(
    tx,
    row,
    userId,
    'visit.done',
    `${title}: visit on ${say(row.day, row.slot, row.startMin, row.endMin)} done`,
  );
  return updated ?? row;
}

/**
 * A lead's site visit is done: the next step is the quotation, today. With `keepPlan` a day set by
 * hand stays, and only gets these words when it has none of its own.
 */
async function quotationNext(tx: DatabaseExecutor, leadId: string, keepPlan: boolean, now: Date) {
  const [lead] = await tx
    .select({ on: leads.nextActionOn, note: leads.nextActionNote })
    .from(leads)
    .where(eq(leads.id, leadId));
  const planned = keepPlan && lead?.on && !isSurveyPlan(lead.note);
  if (planned && lead.note) return;
  await tx
    .update(leads)
    .set({
      ...(planned
        ? {}
        : { nextActionOn: todayIn(currentCalendar().timeZone, now), nextActionTime: null }),
      nextActionNote: 'Send the quotation — site visit done',
      updatedAt: now,
    })
    .where(eq(leads.id, leadId));
}

/**
 * The work of this visit is finished (its task was completed). On or after its day the visit
 * happened; before it nobody went, so it is not needed any more (QA A-73).
 */
export async function closeWithWork(
  tx: DatabaseExecutor,
  row: VisitRow,
  userId: string | null,
  title: string,
): Promise<void> {
  const now = new Date();
  if (row.day <= todayIn(currentCalendar().timeZone, now)) {
    await finishVisit(tx, row, userId, title);
    return;
  }
  await tx
    .update(visits)
    .set({ status: 'cancelled', cancelledAt: now, cancelReason: VISIT_NOT_NEEDED, updatedAt: now })
    .where(eq(visits.id, row.id));
  await settleVisitActions(tx, row, 'cancelled');
  await logVisit(
    tx,
    row,
    userId,
    'visit.not_needed',
    `${title}: visit on ${say(row.day, row.slot, row.startMin, row.endMin)} is not needed, the work is finished`,
  );
}

/** The customer said [Confirm] / [I'll be there]. */
export async function customerConfirmed(
  tx: DatabaseExecutor,
  row: VisitRow,
  title: string,
): Promise<void> {
  await tx
    .update(visits)
    .set({ customerConfirmedAt: new Date(), customerCannotAt: null, updatedAt: new Date() })
    .where(eq(visits.id, row.id));
  await settleVisitActions(tx, row, 'closed', ['presence']);
  await logVisit(
    tx,
    row,
    null,
    'visit.customer_confirmed',
    `${title}: the customer confirmed ${say(row.day, row.slot, row.startMin, row.endMin)}`,
  );
}
