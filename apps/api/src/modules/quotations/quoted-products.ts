import type { products } from '@oneohm/database';

type ProductRow = typeof products.$inferSelect;

/** The starter catalog's placeholder brand is not shown before a product name. */
const PLACEHOLDER_BRAND = 'Starter catalog';

/**
 * What a quotation keeps of a product: its name and specifications, never money. Migration
 * 0122 kept the same fields for the quotations saved before this.
 */
const KEPT = [
  'id',
  'name',
  'brand',
  'wattageWp',
  'minWattageWp',
  'maxWattageWp',
  'ratedW',
  'dcr',
  'efficiencyBp',
  'technology',
  'warrantyYears',
  'performanceWarrantyYears',
  'modelNumber',
  'mpptCount',
  'voltage',
  'capacityWh',
] as const satisfies readonly (keyof ProductRow)[];

export type QuotedProduct = Pick<ProductRow, (typeof KEPT)[number]>;

/** "Adani TOPCon 500": the brand, unless it is the placeholder, and the name. */
export const productTitle = ({ brand, name }: Pick<ProductRow, 'brand' | 'name'>): string =>
  brand && brand !== PLACEHOLDER_BRAND ? `${brand} ${name}` : name;

export const quotedProduct = (row: QuotedProduct): QuotedProduct =>
  Object.fromEntries(KEPT.map((key) => [key, row[key]])) as QuotedProduct;

/**
 * A catalog row as the quotation had it: a later change in the catalog never alters the
 * paper, the survey price or the warranty of a system already quoted. Its money and stock
 * stay as they are today; a product the quotation does not name is left alone.
 */
export function asQuoted<T extends { readonly id: string }>(row: T, snapshot: unknown): T {
  const list = (snapshot as { products?: unknown } | null)?.products;
  const kept = Array.isArray(list)
    ? (list as QuotedProduct[]).find((product) => product.id === row.id)
    : undefined;
  return kept ? { ...row, ...kept } : row;
}

/** The products a quotation names, by id, as it had them, with the name its paper prints. */
export const quotedProducts = (
  snapshot: unknown,
  catalog: readonly QuotedProduct[],
): ReadonlyMap<string, QuotedProduct> =>
  new Map(
    catalog.map((row) => {
      const product = quotedProduct(asQuoted(row, snapshot));
      return [row.id, { ...product, name: productTitle(product) }];
    }),
  );
