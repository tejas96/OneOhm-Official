import { type DatabaseExecutor, goodsReceipts, vendorAdvances } from '@oneohm/database';
import { inArray, sql } from 'drizzle-orm';

/**
 * QA F51: for bills still waiting approval, the paid vendor advance on their order that
 * approval will set against them, so the review shows the real amount to pay first.
 */
export async function openAdvancesFor(
  db: DatabaseExecutor,
  billIds: readonly string[],
): Promise<Map<string, number>> {
  if (billIds.length === 0) return new Map();
  const rows = await db
    .select({
      billId: goodsReceipts.payableId,
      open: sql<string>`coalesce((
        select sum(${vendorAdvances.amountPaise} - ${vendorAdvances.adjustedPaise})
        from ${vendorAdvances}
        where ${vendorAdvances.purchaseOrderId} = ${goodsReceipts.purchaseOrderId}
          and ${vendorAdvances.status} = 'paid'
      ), 0)`,
    })
    .from(goodsReceipts)
    .where(inArray(goodsReceipts.payableId, [...billIds]));
  const open = new Map<string, number>();
  for (const row of rows) {
    const paise = Number(row.open);
    if (row.billId && paise > 0) open.set(row.billId, paise);
  }
  return open;
}
