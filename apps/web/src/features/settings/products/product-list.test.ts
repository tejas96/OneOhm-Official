import type { Product } from '@oneohm/api-contracts';
import { describe, expect, it } from 'vitest';
import { filterProducts, missingCosts, productRating } from './product-list';

const product = (change: Partial<Product>): Product => ({
  id: change.sku ?? 'x',
  sku: 'X',
  name: 'X',
  brand: 'X',
  category: 'panel',
  unit: 'nos',
  wattageWp: 550,
  ratedW: null,
  dcr: true,
  pricePaise: 100,
  costPaise: 90,
  taxRateBp: 500,
  active: true,
  ...change,
});
const ALL = { text: '', category: 'all', archived: false, costMissing: false } as const;
const products = [
  product({ sku: 'W-610', name: 'TOPCon DCR 600-620Wp', brand: 'Waaree', costPaise: 0 }),
  product({ sku: 'A-550', name: 'PERC Non-DCR 550Wp', brand: 'Adani', modelNumber: 'ASB-7-550' }),
  product({ sku: 'G-5K', name: '5KW Inverter', brand: 'Goodwe', category: 'inverter' }),
  product({ sku: 'OLD', name: 'Old panel', brand: 'Waaree', active: false, costPaise: 0 }),
];
const found = (filter: Partial<Parameters<typeof filterProducts>[1]>) =>
  filterProducts(products, { ...ALL, ...filter }).map(({ sku }) => sku);

describe('the product list', () => {
  it('finds by name, brand, SKU or model, in any case and word order', () => {
    expect(found({ text: 'topcon waaree' })).toEqual(['W-610']);
    expect(found({ text: 'g-5k' })).toEqual(['G-5K']);
    expect(found({ text: 'asb-7' })).toEqual(['A-550']);
    expect(found({ text: 'nothing' })).toEqual([]);
  });

  it('hides archived products until asked, and combines every filter', () => {
    expect(found({})).toEqual(['W-610', 'A-550', 'G-5K']);
    expect(found({ archived: true })).toContain('OLD');
    expect(found({ costMissing: true })).toEqual(['W-610']);
    expect(found({ costMissing: true, archived: true, text: 'old' })).toEqual(['OLD']);
    expect(found({ category: 'inverter' })).toEqual(['G-5K']);
    expect(found({ category: 'inverter', costMissing: true })).toEqual([]);
  });

  it('counts the products on sale that have no cost', () => {
    expect(missingCosts(products)).toBe(1);
  });

  it('shows the size each category is known by', () => {
    const phase = (value: 'single' | 'three') => (value === 'single' ? '1-ph' : '3-ph');
    const size = (change: Partial<Product>) => productRating(product(change), phase);
    expect(size({ minWattageWp: 540, maxWattageWp: 560 })).toBe('540–560 Wp');
    const none = { wattageWp: null };
    expect(size({ ...none, category: 'inverter', ratedW: 3_300, phase: 'single' })).toBe(
      '3.3 kW · 1-ph',
    );
    expect(size({ ...none, category: 'battery', ratedW: 5_000, capacityWh: 10_000 })).toBe(
      '5 kW · 10 kWh',
    );
    expect(size({ ...none, category: 'cable' })).toBe('—');
  });
});
