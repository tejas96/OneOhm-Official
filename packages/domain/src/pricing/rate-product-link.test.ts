import { describe, expect, it } from 'vitest';
import type { RateKind } from './costing-card';
import type { LineCategory } from './quote-pricing';
import { productFitsRate } from './rate-product-link';

const fit = (kind: RateKind, category: LineCategory, unit = 'm', productUnit = 'm') =>
  productFitsRate({ kind, unit }, { category, unit: productUnit });

describe('a product on a rate line', () => {
  it('is of the same kind', () => {
    expect(fit('structure', 'structure')).toBe('ok');
    expect(fit('cable', 'cable')).toBe('ok');
    expect(fit('electrical', 'electrical')).toBe('ok');
    for (const category of ['cable', 'electrical', 'other'] as const)
      expect(fit('routing', category)).toBe('ok');
    expect(fit('cable', 'transport')).toBe('category');
    expect(fit('cable', 'electrical')).toBe('category');
    expect(fit('structure', 'panel')).toBe('category');
    expect(fit('labour', 'other')).toBe('category');
  });

  it('is counted in the same unit', () => {
    expect(fit('cable', 'cable', 'm', 'lot')).toBe('unit');
    expect(fit('cable', 'transport', 'm', 'lot')).toBe('category');
  });
});
