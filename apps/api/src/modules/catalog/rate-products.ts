import { type LineCategory, productFitsRate, type RateKind } from '@oneohm/domain';

interface LinkedLine {
  readonly label: string;
  readonly kind: RateKind;
  readonly unit: string;
  readonly productId: string | null;
}

interface LinkedProduct {
  readonly id: string;
  readonly active: boolean;
  readonly category: LineCategory;
  readonly unit: string;
}

export interface RateProductProblem {
  readonly index: number;
  readonly reason: 'missing' | 'archived' | 'category' | 'unit';
}

/**
 * A rate line linked to a product sells at that product's catalog price, so the product must
 * be in the catalog, in use, of the same kind and counted in the same unit. Returns the
 * first line that breaks this.
 */
export function rateProductProblem(
  lines: readonly LinkedLine[],
  found: readonly LinkedProduct[],
): RateProductProblem | null {
  const byId = new Map(found.map((product) => [product.id, product]));
  for (const [index, line] of lines.entries()) {
    if (line.productId === null) continue;
    const product = byId.get(line.productId);
    if (!product) return { index, reason: 'missing' };
    if (!product.active) return { index, reason: 'archived' };
    const fit = productFitsRate(line, product);
    if (fit !== 'ok') return { index, reason: fit };
  }
  return null;
}

/** The rate lines that sell a product: it keeps its kind and unit, and stays in use. */
export function rateLinesUsing(
  lines: readonly Pick<LinkedLine, 'label' | 'productId'>[],
  productId: string,
): string[] {
  return lines.filter((line) => line.productId === productId).map((line) => line.label);
}
