import type { RateKind } from './costing-card';
import type { LineCategory } from './quote-pricing';

/** The products that may sell on each kind of rate line; a kind left out names none. */
const FITTING: Partial<Record<RateKind, readonly LineCategory[]>> = {
  structure: ['structure'],
  cable: ['cable'],
  routing: ['cable', 'electrical', 'other'],
  electrical: ['electrical'],
};

/**
 * Whether a rate line may sell a product: its price per piece, metre or set takes the place
 * of the line's own, so it must be the same kind of thing, counted in the same unit.
 */
export function productFitsRate(
  line: { readonly kind: RateKind; readonly unit: string },
  product: { readonly category: LineCategory; readonly unit: string },
): 'ok' | 'category' | 'unit' {
  if (!FITTING[line.kind]?.includes(product.category)) return 'category';
  return line.unit === product.unit ? 'ok' : 'unit';
}
