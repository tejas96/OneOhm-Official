import { payables, type Transaction, workOrderAdvances, workOrders } from '@oneohm/database';
import { formatInr } from '@oneohm/shared';
import { and, eq, gt, inArray, sql } from 'drizzle-orm';
import type { Actor } from '../../common/auth/actor';
import { conflict, invalid, notFound } from '../../common/http/errors';
import { withdrawBill } from '../finance/bill-withdraw';
import { presentWorkOrder } from './work-order-read';

/** The work order, locked, when it can still change. */
export async function lockOpenOrder(tx: Transaction, id: string) {
  const [order] = await tx.select().from(workOrders).where(eq(workOrders.id, id)).for('update');
  if (!order) throw notFound('That work order');
  if (order.status !== 'open' && order.status !== 'in_progress')
    throw conflict('This work order is closed.', 'closed');
  return order;
}

/**
 * The bills of advances nobody has paid are cancelled with the work order, so no money goes
 * out for work that will not happen. An advance that is part paid stays, as its money is
 * gone; its bill says not to pay the rest. Returns how much was stopped.
 */
export async function stopUnpaidAdvances(
  tx: Transaction,
  actor: Actor,
  order: { readonly id: string; readonly number: string },
  reason: string,
): Promise<number> {
  const unpaid = await tx
    .select({ payableId: payables.id, amount: workOrderAdvances.amountPaise })
    .from(workOrderAdvances)
    .innerJoin(payables, eq(payables.id, workOrderAdvances.payableId))
    .where(
      and(
        eq(workOrderAdvances.workOrderId, order.id),
        inArray(payables.status, ['pending', 'approved']),
        eq(payables.paidPaise, 0),
      ),
    );
  await tx
    .update(payables)
    .set({
      description: sql`${payables.description} || ' (order cancelled: do not pay the rest)'`,
      updatedAt: new Date(),
    })
    .where(
      and(
        inArray(
          payables.id,
          tx
            .select({ id: workOrderAdvances.payableId })
            .from(workOrderAdvances)
            .where(eq(workOrderAdvances.workOrderId, order.id)),
        ),
        eq(payables.status, 'approved'),
        gt(payables.paidPaise, 0),
      ),
    );
  for (const bill of unpaid)
    await withdrawBill(tx, actor, bill.payableId, `${order.number} was cancelled: ${reason}`);
  return unpaid.reduce((sum, bill) => sum + bill.amount, 0);
}

/**
 * An advance or a deduction can be at most what the order still has to pay; above that the
 * contractor would owe money back that OneOhm cannot take off any bill.
 */
export async function assertWithinWorth(
  tx: Transaction,
  id: string,
  amountPaise: number,
  field: 'amountPaise' | 'deductionPaise',
): Promise<void> {
  const { settlement, number } = await presentWorkOrder(tx, id);
  const left = settlement.netPayablePaise;
  if (amountPaise <= left) return;
  throw invalid(
    left > 0
      ? `${number} has ${formatInr(left)} left to pay, so it cannot be more than that.`
      : `${number} has nothing left to pay. Add a line for the work first.`,
    { [field]: `At most ${formatInr(left)}.` },
  );
}
