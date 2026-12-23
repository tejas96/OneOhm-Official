import {
  applyVendorAdvances,
  postVendorAdvanceRefunded,
  purchaseOrders,
  type Transaction,
  vendorAdvanceRefunds,
  vendorAdvances,
} from '@oneohm/database';
import { advanceOpen, advanceRoom, type MoneyOutMethod } from '@oneohm/domain';
import { dayText, formatInr } from '@oneohm/shared';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { recordAudit } from '../../common/audit';
import type { Actor } from '../../common/auth/actor';
import { assertMoneyDate } from '../../common/dates';
import { conflict, invalid, notFound } from '../../common/http/errors';
import { advancedOn } from './advance-room';

/** Orders that still take money: placed, and not cancelled or closed. */
const LIVE_ORDERS = ['sent', 'partly_received', 'received'] as const;

/** A paid advance with money still open, locked. */
async function lockOpenAdvance(tx: Transaction, id: string) {
  const [advance] = await tx
    .select()
    .from(vendorAdvances)
    .where(eq(vendorAdvances.id, id))
    .for('update');
  if (!advance) throw notFound('That vendor advance');
  const open = advanceOpen(advance);
  if (open <= 0) {
    throw conflict('This advance has no money left with the vendor.', 'advance_used');
  }
  return { advance, open };
}

/** The vendor sent advance money back: all that is open, or a part of it. */
export async function takeAdvanceBack(
  tx: Transaction,
  actor: Actor,
  id: string,
  input: {
    readonly amountPaise: number;
    readonly method: MoneyOutMethod;
    readonly receivedOn: string;
    readonly reference: string | null;
  },
): Promise<void> {
  assertMoneyDate(input.receivedOn, 'receivedOn');
  const { advance, open } = await lockOpenAdvance(tx, id);
  if (input.amountPaise > open) {
    throw invalid(`Only ${formatInr(open)} of ${advance.number} is still with the vendor.`, {
      amountPaise: `At most ${formatInr(open)}.`,
    });
  }
  if (advance.paidOn && input.receivedOn < advance.paidOn) {
    throw invalid('The money cannot come back before it was paid.', {
      receivedOn: `The advance was paid on ${dayText(advance.paidOn)}.`,
    });
  }
  const [refund] = await tx
    .insert(vendorAdvanceRefunds)
    .values({ ...input, advanceId: id, recordedByUserId: actor.userId })
    .returning({ id: vendorAdvanceRefunds.id });
  if (!refund) throw new Error('Vendor advance refund insert returned nothing.');
  await tx
    .update(vendorAdvances)
    .set({
      refundedPaise: sql`${vendorAdvances.refundedPaise} + ${input.amountPaise}`,
      updatedAt: new Date(),
    })
    .where(eq(vendorAdvances.id, id));
  await postVendorAdvanceRefunded(tx, refund.id, actor.userId);
  await recordAudit(tx, actor.userId, 'vendor_advance.refunded', 'vendor_advance', id, {
    amountPaise: input.amountPaise,
    method: input.method,
  });
}

/**
 * The order fell through but the vendor keeps the money for another one: the advance moves
 * to that order and is set against its approved bills. No money moves, so nothing is posted.
 */
export async function moveAdvance(
  tx: Transaction,
  actor: Actor,
  id: string,
  purchaseOrderId: string,
): Promise<void> {
  const { advance, open } = await lockOpenAdvance(tx, id);
  const [order] = await tx
    .select()
    .from(purchaseOrders)
    .where(eq(purchaseOrders.id, purchaseOrderId))
    .for('update');
  const live = order && LIVE_ORDERS.some((status) => status === order.status);
  if (!live || order.vendorId !== advance.vendorId || order.id === advance.purchaseOrderId) {
    throw invalid('Pick another open order of the same vendor.', {
      purchaseOrderId: 'Pick another open order of the same vendor.',
    });
  }
  const room = advanceRoom(order.totalPaise, await advancedOn(tx, order.id));
  if (open > room) {
    throw invalid(`${order.number} takes at most ${formatInr(room)} more in advances.`, {
      purchaseOrderId: `Takes at most ${formatInr(room)} more.`,
    });
  }
  await tx
    .update(vendorAdvances)
    .set({ purchaseOrderId: order.id, updatedAt: new Date() })
    .where(eq(vendorAdvances.id, id));
  const adjusted = await applyVendorAdvances(tx, order.id, actor.userId);
  await recordAudit(tx, actor.userId, 'vendor_advance.moved', 'vendor_advance', id, {
    openPaise: open,
    fromPurchaseOrderId: advance.purchaseOrderId,
    toPurchaseOrder: order.number,
    adjustments: adjusted,
  });
}

/**
 * An order is cancelled or closed short: advances nobody paid yet are cancelled with it.
 * Paid ones stay open until the money comes back or moves to another order.
 */
export async function stopOrderAdvances(
  tx: Transaction,
  actor: Actor,
  purchaseOrderId: string,
): Promise<void> {
  const now = new Date();
  const stopped = await tx
    .update(vendorAdvances)
    .set({ status: 'cancelled', cancelledAt: now, updatedAt: now })
    .where(
      and(
        eq(vendorAdvances.purchaseOrderId, purchaseOrderId),
        inArray(vendorAdvances.status, ['pending', 'approved']),
      ),
    )
    .returning({ id: vendorAdvances.id });
  for (const row of stopped)
    await recordAudit(tx, actor.userId, 'vendor_advance.cancelled', 'vendor_advance', row.id, {
      reason: 'order_ended',
    });
}
