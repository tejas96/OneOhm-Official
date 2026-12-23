import {
  payables,
  payoutRequests,
  returnAdvancesOf,
  reversePayableApproved,
  type Transaction,
} from '@oneohm/database';
import { formatInr } from '@oneohm/shared';
import { and, eq } from 'drizzle-orm';
import type { Actor } from '../../common/auth/actor';
import { conflict, notFound } from '../../common/http/errors';
import { assertNoOpenPayout } from './payable-payout-guard';

/**
 * Takes back a bill nobody has paid, in the caller's transaction: it becomes cancelled with
 * the reason, its ledger entry gets an equal and opposite one, a vendor advance set against
 * it is open again, and open asks to send it by bank are closed. Nothing is deleted.
 * Refused once money went out, or while a bank transfer is on its way.
 */
export async function withdrawBill(
  tx: Transaction,
  actor: Actor,
  id: string,
  reason: string,
): Promise<typeof payables.$inferSelect> {
  await assertNoOpenPayout(tx, id);
  const [bill] = await tx.select().from(payables).where(eq(payables.id, id));
  if (!bill) throw notFound('That bill');
  if (bill.status === 'cancelled') throw conflict('This bill is already cancelled.', 'cancelled');
  if (bill.paidPaise > 0) {
    throw conflict(
      `${formatInr(bill.paidPaise)} of this bill is already paid. Undo the payment first.`,
      'paid',
    );
  }
  const now = new Date();
  await tx
    .update(payoutRequests)
    .set({
      status: 'declined',
      decidedByUserId: actor.userId,
      decidedAt: now,
      decisionNote: 'The bill was cancelled.',
    })
    .where(and(eq(payoutRequests.payableId, id), eq(payoutRequests.status, 'open')));
  await tx
    .update(payables)
    .set({
      status: 'cancelled',
      cancelledAt: now,
      cancelledByUserId: actor.userId,
      cancelReason: reason,
      updatedAt: now,
    })
    .where(eq(payables.id, id));
  await returnAdvancesOf(tx, id, actor.userId, `Bill cancelled: ${reason}`);
  await reversePayableApproved(tx, id, actor.userId, `Bill cancelled: ${reason}`);
  return bill;
}
