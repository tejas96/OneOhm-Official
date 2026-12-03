import {
  customerActions,
  type DatabaseExecutor,
  messageTemplates,
  queueCustomerMessage,
} from '@oneohm/database';
import { factLabel, isPresenceKind, templateIsOn } from '@oneohm/domain';
import { eq } from 'drizzle-orm';
import { daySpan } from '../../common/notices';
import { contactOf } from './visit-capacity';
import type { VisitRow } from './visit-effects';
import { bookedMessage, presenceMessage } from './visit-messages';
import type { VisitTarget } from './visit-reads';
import { tellVisit, visitContext } from './visit-tell';
import { VISIT_WORDS } from './visit-words';

export async function templateOn(db: DatabaseExecutor, key: string): Promise<boolean> {
  const [row] = await db
    .select({ active: messageTemplates.active })
    .from(messageTemplates)
    .where(eq(messageTemplates.key, key))
    .limit(1);
  return templateIsOn(key, row);
}

/**
 * True when booking a day would not reach the customer on WhatsApp: no chat is open and the
 * "Visit booked" message (and, for a service request, its older one) is switched off.
 */
export async function bookedMessageOff(
  db: DatabaseExecutor,
  target: VisitTarget,
): Promise<boolean> {
  if (!target.mayMessage || isPresenceKind(target.kind)) return false;
  const ctx = await visitContext(db, target);
  if (ctx.chatOpen || (await templateOn(db, 'visit_booked'))) return false;
  return !(target.serviceRequestId && (await templateOn(db, 'service_visit_booked')));
}

/**
 * Tells the customer the day the team set: "Booked ✅ …" with [Okay] [Change day] (or the DISCOM
 * date with [I'll be there] [Change day], and its presence ask). Outside the 24-hour window the
 * approved template goes; until it is switched on a service visit keeps its older message.
 */
export async function tellBooked(
  tx: DatabaseExecutor,
  target: VisitTarget,
  row: VisitRow,
  moved: boolean,
  userId: string | null,
): Promise<void> {
  const ctx = await visitContext(tx, target);
  const key = `visit:${row.id}:${row.day}:${row.slot}:${Date.now()}`;
  // A DISCOM date is always for a project's customer; a lead's survey has no customer yet.
  if (isPresenceKind(row.kind) && row.customerId) {
    await tx.insert(customerActions).values({
      type: 'presence',
      customerId: row.customerId,
      projectId: row.projectId,
      leadId: row.leadId,
      propertyId: row.propertyId,
      taskId: row.taskId,
      title: `${target.title} on ${row.day}`,
      payload: { visitId: row.id, visitKind: row.kind },
      requestedByUserId: userId,
    });
    await tellVisit(
      tx,
      ctx,
      () =>
        presenceMessage({
          customer: target.customerName,
          visitId: row.id,
          home: target.home,
          kind: row.kind,
          day: row.day,
        }),
      key,
      userId,
    );
    return;
  }
  if (!ctx.chatOpen && target.serviceRequestId && !(await templateOn(tx, 'visit_booked'))) {
    await queueCustomerMessage(
      tx,
      target.phone,
      'service_visit_booked',
      {
        customer: target.customerName,
        topic: factLabel(target.title),
        date: daySpan(row.day, row.day),
      },
      `service_visit_booked:${target.serviceRequestId}:${row.day}`,
    );
    return;
  }
  const who = await contactOf(tx, row.crewUserIds[0]);
  await tellVisit(
    tx,
    ctx,
    () =>
      bookedMessage({
        customer: target.customerName,
        visitId: row.id,
        day: row.day,
        slot: row.slot,
        startMin: row.startMin,
        endMin: row.endMin,
        staff: who?.name ?? VISIT_WORDS.pick.team,
        phone: who?.phone ?? '',
        moved,
      }),
    key,
    userId,
  );
}
