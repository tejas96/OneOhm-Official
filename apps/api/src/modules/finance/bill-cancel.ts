import {
  notifyHolders,
  payables,
  type Transaction,
  workOrderAdvances,
  workOrders,
} from '@oneohm/database';
import { formatInr } from '@oneohm/shared';
import { eq, or, sql } from 'drizzle-orm';
import { recordAudit } from '../../common/audit';
import type { Actor } from '../../common/auth/actor';
import { conflict } from '../../common/http/errors';
import { assertBillWithinLimit } from '../business-settings/approval-limit';
import { withdrawBill } from './bill-withdraw';

/**
 * Finance cancels a wrong or double bill, with a reason. A bill still waiting for approval
 * can be cancelled by whoever records payments; an approved one needs the same right as
 * approving it. Bills OneOhm works out itself are changed where they come from.
 */
export async function cancelBill(
  tx: Transaction,
  actor: Actor,
  id: string,
  reason: string,
): Promise<void> {
  const [before] = await tx
    .select({ status: payables.status })
    .from(payables)
    .where(eq(payables.id, id))
    .for('update');
  await assertCancelledHere(tx, id);
  // Anything past approval, so also a bill an advance covered in full ("paid", no money out).
  if (before && before.status !== 'pending') await assertBillWithinLimit(tx, actor, id);
  await releaseAdvance(tx, id);
  const bill = await withdrawBill(tx, actor, id, reason);
  await recordAudit(tx, actor.userId, 'payable.cancelled', 'payable', id, {
    amountPaise: bill.amountPaise,
    was: bill.status,
    reason,
  });
  await notifyHolders(
    tx,
    'finance.approve_payments',
    {
      kind: 'payable_cancelled',
      title: `${formatInr(bill.amountPaise)} bill from ${bill.partyName} was cancelled`,
      body: `${bill.description}. Reason: ${reason}`,
      dedupeKey: `payable_cancelled:${id}`,
      subject: { type: 'payable', id, projectId: bill.projectId },
    },
    actor.userId,
  );
}

/** Staff money and a finished work order's bill are worked out elsewhere. */
async function assertCancelledHere(tx: Transaction, id: string): Promise<void> {
  const [bill] = await tx
    .select({ party: payables.party })
    .from(payables)
    .where(eq(payables.id, id));
  if (bill?.party === 'employee') {
    throw conflict(
      'This is money for an employee. A travel claim is voided in People, not here.',
      'employee_bill',
    );
  }
  const [order] = await tx
    .select({ number: workOrders.number })
    .from(workOrders)
    .where(or(eq(workOrders.payableId, id), eq(workOrders.retentionPayableId, id)))
    .limit(1);
  if (order) {
    throw conflict(
      `This bill comes from finished work order ${order.number}, so it cannot be cancelled.`,
      'work_order_bill',
    );
  }
}

/** An advance that is not paid any more no longer comes off the work order. */
async function releaseAdvance(tx: Transaction, id: string): Promise<void> {
  const [row] = await tx
    .select({ amount: workOrderAdvances.amountPaise, order: workOrders })
    .from(workOrderAdvances)
    .innerJoin(workOrders, eq(workOrders.id, workOrderAdvances.workOrderId))
    .where(eq(workOrderAdvances.payableId, id))
    .for('update', { of: workOrders });
  if (!row) return;
  if (row.order.status === 'completed') {
    throw conflict(
      `Work order ${row.order.number} is finished and this advance already came off its bill.`,
      'advance_settled',
    );
  }
  await tx
    .update(workOrders)
    .set({ advancesPaise: sql`${workOrders.advancesPaise} - ${row.amount}` })
    .where(eq(workOrders.id, row.order.id));
}
