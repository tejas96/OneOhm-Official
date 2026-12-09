import type { StockLocation, StockLocationData } from '@oneohm/api-contracts';
import { type Database, stockLocations } from '@oneohm/database';
import { asc, eq } from 'drizzle-orm';
import { recordAudit } from '../../common/audit';
import type { Actor } from '../../common/auth/actor';
import { invalid, notFound } from '../../common/http/errors';
import { formatPhone } from '../reports/quotation-document';

type LocationRow = typeof stockLocations.$inferSelect;
type LocationChange = Omit<StockLocationData, 'code'> & { readonly active: boolean };

/** A store as the API shows it, with who to call there (catalog spec §3). */
export const presentLocation = (row: LocationRow): StockLocation => ({
  id: row.id,
  code: row.code,
  name: row.name,
  address: row.address,
  contactName: row.contactName,
  contactPhone: row.contactPhoneE164,
  contactEmail: row.contactEmail,
  active: row.active,
});

/**
 * The "From" block of a dispatch paper: the store's address (else the company's) and its
 * contact with mobile. Without a contact the letterhead's company phone serves, as before.
 */
export const storeFrom = (store: LocationRow, companyAddress: string) => ({
  address: store.address ?? companyAddress,
  contact: [store.contactName, store.contactPhoneE164 && formatPhone(store.contactPhoneE164)]
    .filter(Boolean)
    .join(' · '),
});

const contactColumns = (input: Omit<StockLocationData, 'code'>) => ({
  name: input.name,
  address: input.address,
  contactName: input.contactName,
  contactPhoneE164: input.contactPhone,
  contactEmail: input.contactEmail,
});

export async function listLocations(db: Database): Promise<StockLocation[]> {
  const rows = await db.select().from(stockLocations).orderBy(asc(stockLocations.name));
  return rows.map(presentLocation);
}

export async function createLocation(
  db: Database,
  actor: Actor,
  input: StockLocationData,
): Promise<StockLocation> {
  const [taken] = await db
    .select({ id: stockLocations.id })
    .from(stockLocations)
    .where(eq(stockLocations.code, input.code));
  if (taken) throw invalid('That code is in use.', { code: 'Pick another code.' });
  const [row] = await db
    .insert(stockLocations)
    .values({ code: input.code, ...contactColumns(input) })
    .returning();
  if (!row) throw new Error('Location insert returned nothing.');
  await recordAudit(db, actor.userId, 'stock_location.created', 'stock_location', row.id, {
    ...input,
  });
  return presentLocation(row);
}

/** Name, address, contact and whether the store is in use; its code stays. */
export async function updateLocation(
  db: Database,
  actor: Actor,
  id: string,
  input: LocationChange,
): Promise<StockLocation> {
  const [row] = await db
    .update(stockLocations)
    .set({ ...contactColumns(input), active: input.active })
    .where(eq(stockLocations.id, id))
    .returning();
  if (!row) throw notFound('That stock location');
  await recordAudit(db, actor.userId, 'stock_location.updated', 'stock_location', id, {
    ...input,
  });
  return presentLocation(row);
}
