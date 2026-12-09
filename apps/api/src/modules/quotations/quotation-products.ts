import { type Database, products, rateCards } from '@oneohm/database';
import { toCostingCard } from '@oneohm/domain';
import { desc, inArray } from 'drizzle-orm';

/** The starter catalog's placeholder brand is not shown before a product name. */
const PLACEHOLDER_BRAND = 'Starter catalog';

/**
 * The names of the products a quotation names, archived ones too, so an old quote still
 * says what was quoted after the product leaves the catalog.
 */
export async function productNamesOf(
  db: Database,
  ids: readonly (string | null | undefined)[],
): Promise<Record<string, string>> {
  const wanted = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  if (wanted.length === 0) return {};
  const rows = await db
    .select({ id: products.id, name: products.name, brand: products.brand })
    .from(products)
    .where(inArray(products.id, wanted));
  return Object.fromEntries(
    rows.map(({ id, name, brand }) => [
      id,
      brand && brand !== PLACEHOLDER_BRAND ? `${brand} ${name}` : name,
    ]),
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
