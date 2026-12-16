import {
  type DatabaseExecutor,
  installedAssets,
  materialSlipLines,
  purchaseOrderLines,
  purchaseRequestLines,
  quotationInverters,
  quotationLines,
  quotations,
  stockMovements,
  stockSerials,
} from '@oneohm/database';
import { eq, exists, or, sql } from 'drizzle-orm';

/**
 * Whether a quotation, an order, the store or an installed system already counts on what
 * this product is. Vendor lists and stock minimums do not matter: they hold no size or price.
 */
export async function productInUse(db: DatabaseExecutor, id: string): Promise<boolean> {
  const one = { one: sql`1` };
  const used = or(
    exists(
      db
        .select(one)
        .from(quotations)
        .where(
          or(
            eq(quotations.panelProductId, id),
            eq(quotations.inverterProductId, id),
            eq(quotations.batteryProductId, id),
          ),
        ),
    ),
    ...[
      quotationLines,
      quotationInverters,
      purchaseOrderLines,
      purchaseRequestLines,
      stockMovements,
      stockSerials,
      materialSlipLines,
      installedAssets,
    ].map((table) => exists(db.select(one).from(table).where(eq(table.productId, id)))),
  );
  const result = await db.execute<{ used: boolean }>(sql`select ${used} as used`);
  return result.rows[0]?.used === true;
}
