import { isInverterLineKey } from './inverter-picks';
import type { PricedProduct } from './rate-card';

/** A priced line of an accepted quotation, as saved. */
export interface SavedLinePrice {
  readonly key: string;
  readonly unitPricePaise: number;
  /** The part of the rate that paid for gifts; it is shared again, so it comes off first. */
  readonly giftUnitPaise?: number | undefined;
  readonly unitCostPaise: number;
  readonly taxRateBp: number;
  /** The catalog product on the line; tells a quotation's inverters apart. */
  readonly productId?: string | null | undefined;
}

/**
 * The product at the price it carried on the accepted quotation (PRD 3.9: rate changes
 * never silently change accepted quotations). Falls back to today's catalog price when
 * that line is missing.
 */
export function atAcceptedPrice<T extends PricedProduct>(
  product: T,
  lines: readonly SavedLinePrice[],
  key: 'panel' | 'inverter' | 'battery',
): T {
  const saved =
    key === 'inverter'
      ? lines.find((line) =>
          line.productId === undefined
            ? line.key === 'inverter'
            : isInverterLineKey(line.key) && line.productId === product.id,
        )
      : lines.find((line) => line.key === key);
  if (!saved) return product;
  return {
    ...product,
    pricePaise: saved.unitPricePaise - (saved.giftUnitPaise ?? 0),
    costPaise: saved.unitCostPaise,
    taxRateBp: saved.taxRateBp,
  };
}
