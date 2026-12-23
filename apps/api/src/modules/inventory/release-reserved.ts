import { stockReservations, stockSerials, type Transaction } from '@oneohm/database';
import { and, eq, inArray } from 'drizzle-orm';
import { recordAudit } from '../../common/audit';
import { activeReservations } from './reservation-helpers';
import { moveStock } from './stock-ledger';

/** Puts everything the store holds for a project back on the free shelf; false when nothing was. */
export async function releaseReserved(
  tx: Transaction,
  projectId: string,
  userId: string,
): Promise<boolean> {
  const active = await activeReservations(tx, projectId);
  if (active.length === 0) return false;
  for (const row of active) {
    await moveStock(tx, {
      productId: row.productId,
      label: 'this item',
      locationId: row.locationId,
      kind: 'release',
      onHand: 0,
      reserved: -row.quantity,
      projectId,
      referenceId: row.id,
      userId,
    });
  }
  await tx
    .update(stockReservations)
    .set({ status: 'released', updatedAt: new Date() })
    .where(
      inArray(
        stockReservations.id,
        active.map((row) => row.id),
      ),
    );
  await tx
    .update(stockSerials)
    .set({ status: 'in_stock', projectId: null, updatedAt: new Date() })
    .where(and(eq(stockSerials.projectId, projectId), eq(stockSerials.status, 'reserved')));
  await recordAudit(tx, userId, 'material.released', 'project', projectId);
  return true;
}
