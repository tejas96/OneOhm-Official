import type { Product, QuotationDetail } from '@oneohm/api-contracts';
import { describe, expect, it } from 'vitest';
import { EMPTY_BUILDER, fromQuotation } from './builder-state';
import { withGpsDistance, withSuggestions } from './builder-suggestions';

const product = (over: Partial<Product>) =>
  ({ active: true, pricePaise: 100, name: 'x', sku: 'x', ...over }) as Product;
const catalog = {
  panels: [product({ id: 'mono-dcr', category: 'panel', wattageWp: 540, dcr: true })],
  inverters: [product({ id: 'inv-5', category: 'inverter', ratedW: 5000 })],
};
const quoted = fromQuotation({
  input: {
    propertyId: 'site',
    subsidyCategory: 'individual',
    systemType: 'on_grid',
    targetWp: 10_000,
    panelProductId: 'audit-600-non-dcr',
    inverters: [{ productId: 'inv-5', quantity: 2 }],
    structureType: 'rcc_elevated',
    floors: 1,
    distanceKm: 12,
    discountPaise: 0,
  },
} as unknown as QuotationDetail);

describe('withSuggestions', () => {
  it('never changes the products of the quotation being revised (QA A-37)', () => {
    expect(withSuggestions(quoted, catalog)).toBe(quoted);
  });

  it('suggests a panel and inverter for a new quotation', () => {
    const next = withSuggestions({ ...EMPTY_BUILDER, targetKw: '5' }, catalog);
    expect(next.panelProductId).toBe('mono-dcr');
    expect(next.inverters).toEqual([{ productId: 'inv-5', quantity: '1' }]);
  });
});

describe('withGpsDistance', () => {
  it('fills the distance until someone typed it', () => {
    expect(withGpsDistance(EMPTY_BUILDER, 40).distanceKm).toBe('40');
    expect(withGpsDistance(quoted, 40)).toBe(quoted);
  });
});
