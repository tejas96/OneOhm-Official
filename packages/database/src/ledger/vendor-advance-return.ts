import { type MoneyOutMethod, vendorAdvanceRefundedPosting } from '@oneohm/domain';
import { and, eq, sql } from 'drizzle-orm';
import type { DatabaseExecutor } from '../client';
import {
  goodsReceipts,
  journalEntries,
  payables,
  purchaseOrders,
  vendorAdvanceAdjustments,
  vendorAdvanceRefunds,
  vendorAdvances,
  vendors,
} from '../schema';
import { postJournal } from './post-journal';
import { reverseEntry } from './receivable-postings';
import { applyVendorAdvances } from './vendor-advance-postings';

/** Advance money the vendor sent back, booked once: Dr bank or cash, Cr vendor advances. */
export async function postVendorAdvanceRefunded(
  db: DatabaseExecutor,
  refundId: string,
  userId: string | null,
): Promise<void> {
  const [row] = await db
    .select({
      refund: vendorAdvanceRefunds,
      number: vendorAdvances.number,
      vendor: vendors.name,
      order: purchaseOrders.number,
      projectId: purchaseOrders.projectId,
    })
    .from(vendorAdvanceRefunds)
    .innerJoin(vendorAdvances, eq(vendorAdvances.id, vendorAdvanceRefunds.advanceId))
    .innerJoin(vendors, eq(vendors.id, vendorAdvances.vendorId))
    .innerJoin(purchaseOrders, eq(purchaseOrders.id, vendorAdvances.purchaseOrderId))
    .where(eq(vendorAdvanceRefunds.id, refundId))
    .limit(1);
  if (!row) return;
  const { refund } = row;
  const reference = refund.reference ? ` · ${refund.reference}` : '';
  await postJournal(db, {
    entryDate: refund.receivedOn,
    memo: `Vendor advance sent back · ${row.number} · ${row.vendor} · ${row.order}${reference}`,
    sourceType: 'vendor_advance_refunded',
    sourceId: refund.id,
    projectId: row.projectId,
    postedByUserId: userId,
    lines: vendorAdvanceRefundedPosting({
      method: refund.method as MoneyOutMethod,
      amountPaise: refund.amountPaise,
    }),
  });
}

/**
 * A bill is cancelled: advances set against it are open again (their ledger entries are
 * reversed) and go to the next approved bill of the same order, if there is one.
 */
export async function returnAdvancesOf(
  db: DatabaseExecutor,
  payableId: string,
  userId: string | null,
  reason: string,
): Promise<number> {
  const used = await db
    .select()
    .from(vendorAdvanceAdjustments)
    .where(eq(vendorAdvanceAdjustments.payableId, payableId))
    .for('update');
  for (const row of used) {
    const [entry] = await db
      .select({
        id: journalEntries.id,
        number: journalEntries.number,
        projectId: journalEntries.projectId,
      })
      .from(journalEntries)
      .where(
        and(
          eq(journalEntries.sourceType, 'vendor_advance_adjusted'),
          eq(journalEntries.sourceId, row.id),
        ),
      )
      .limit(1);
    if (entry) await reverseEntry(db, entry, userId, reason);
    await db
      .update(vendorAdvances)
      .set({
        adjustedPaise: sql`${vendorAdvances.adjustedPaise} - ${row.amountPaise}`,
        updatedAt: new Date(),
      })
      .where(eq(vendorAdvances.id, row.advanceId));
    await db.delete(vendorAdvanceAdjustments).where(eq(vendorAdvanceAdjustments.id, row.id));
  }
  if (used.length === 0) return 0;
  await db.update(payables).set({ advanceAdjustedPaise: 0 }).where(eq(payables.id, payableId));
  const [receipt] = await db
    .select({ orderId: goodsReceipts.purchaseOrderId })
    .from(goodsReceipts)
    .where(eq(goodsReceipts.payableId, payableId))
    .limit(1);
  if (receipt) await applyVendorAdvances(db, receipt.orderId, userId);
  return used.reduce((sum, row) => sum + row.amountPaise, 0);
}
