import { type Database, products, rateCards } from '@oneohm/database';
import { toCostingCard } from '@oneohm/domain';
import { desc, inArray } from 'drizzle-orm';
import { quotedProducts } from './quoted-products';

/**
 * The names of the products a quotation names, as they were when it was saved, archived ones
 * too, so an old quote still says what was quoted.
 */
export async function productNamesOf(
  db: Database,
  ids: readonly (string | null | undefined)[],
  snapshot: unknown,
): Promise<Record<string, string>> {
  const wanted = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  if (wanted.length === 0) return {};
  const rows = await db.select().from(products).where(inArray(products.id, wanted));
  return Object.fromEntries(
    [...quotedProducts(snapshot, rows)].map(([id, product]) => [id, product.name]),
  );
}

/**
 * The structure kind's name in today's rate card, for a quotation that kept no rates of its
 * own (one moved from the old app). Null keeps the built-in words.
 */
export async function currentStructureName(db: Database, type: string): Promise<string | null> {
  const [row] = await db
    .select({ rates: rateCards.rates })
    .from(rateCards)
    .orderBy(desc(rateCards.updatedAt))
    .limit(1);
  if (!row) return null;
  return toCostingCard(row.rates).sites[type]?.name?.trim() || null;
}
