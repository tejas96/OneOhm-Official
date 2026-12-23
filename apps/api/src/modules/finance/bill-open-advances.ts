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
      // Tables spelled out: drizzle leaves a lone table's columns bare, so the order matched
      // itself and every bill showed the open advances of all vendors.
      open: sql<string>`coalesce((
        select sum(a.amount_paise - a.adjusted_paise - a.refunded_paise)
        from ${vendorAdvances} a
        where a.purchase_order_id = ${goodsReceipts}.purchase_order_id and a.status = 'paid'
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
