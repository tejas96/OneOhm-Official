import {
  type DatabaseExecutor,
  goodsReceipts,
  vendorAdvanceAdjustments,
  vendorAdvances,
} from '@oneohm/database';
import { sql } from 'drizzle-orm';

/**
 * How much of an order's worth its advances already take: what was given less what came back.
 * The part of a moved advance that paid another order's bill does not count here.
 */
export async function advancedOn(db: DatabaseExecutor, purchaseOrderId: string): Promise<number> {
  const { rows } = await db.execute<{ total: string }>(sql`
    select coalesce(sum(a.amount_paise - a.refunded_paise - coalesce((
      select sum(d.amount_paise) from ${vendorAdvanceAdjustments} d
        join ${goodsReceipts} g on g.payable_id = d.payable_id
       where d.advance_id = a.id and g.purchase_order_id <> a.purchase_order_id), 0)), 0) as total
      from ${vendorAdvances} a
     where a.purchase_order_id = ${purchaseOrderId} and a.status <> 'cancelled'`);
  return Number(rows[0]?.total ?? 0);
}
