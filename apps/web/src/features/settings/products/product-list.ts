import type { Product } from '@oneohm/api-contracts';
import { type ElectricPhase, type LineCategory, panelWattageText } from '@oneohm/domain';
import { formatWp } from '@oneohm/shared';
import { batteryLine } from '@/components/product-search';
import { matchesSearch } from '@/lib/use-search-param';

export interface ProductFilter {
  readonly text: string;
  readonly category: LineCategory | 'all';
  /** Show archived products too. */
  readonly archived: boolean;
  /** Only products whose cost was never set. */
  readonly costMissing: boolean;
}

export const filterProducts = (products: readonly Product[], filter: ProductFilter): Product[] =>
  products.filter(
    (product) =>
      (filter.archived || product.active) &&
      (filter.category === 'all' || product.category === filter.category) &&
      (!filter.costMissing || product.costPaise === 0) &&
      matchesSearch(filter.text, [
        product.name,
        product.brand,
        product.sku,
        product.modelNumber ?? null,
      ]),
  );

/** Products on sale whose cost was never set: their margin is not known. */
export const missingCosts = (products: readonly Product[]): number =>
  products.filter((product) => product.active && product.costPaise === 0).length;

/** "600–620 Wp" for a panel, "5 kW · 1-ph" for an inverter, "5 kW · 10 kWh" for a battery. */
export function productRating(product: Product, phase: (value: ElectricPhase) => string): string {
  if (product.wattageWp)
    return product.minWattageWp && product.maxWattageWp
      ? panelWattageText(product)
      : formatWp(product.wattageWp);
  if (!product.ratedW) return '—';
  if (product.category === 'battery') return batteryLine(product) ?? '—';
  const output =
    product.ratedW >= 1000
      ? `${(product.ratedW / 1000).toLocaleString('en-IN')} kW`
      : `${product.ratedW.toLocaleString('en-IN')} W`;
  return product.category === 'inverter' && product.phase
    ? `${output} · ${phase(product.phase)}`
    : output;
}
