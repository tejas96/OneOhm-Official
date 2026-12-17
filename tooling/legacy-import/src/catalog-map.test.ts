import { describe, expect, it } from 'vitest';
import { type OldProduct, productRow } from './catalog-map.js';

const old = (over: Partial<OldProduct>): OldProduct => ({
  id: 'p1',
  name: 'Product',
  code: 'CODE-1',
  description: null,
  model_number: null,
  unit_of_measure: 'pcs',
  product_warranty_years: 5,
  performance_warranty_years: null,
  status: 'active',
  type_code: 'inverter',
  brand: 'Deye',
  spec: { capacity_kw: 5, phase_type: 'single_phase' },
  price: '40000',
  gst: '5',
  multiplier: null,
  price_id: 'price-1',
  ...over,
});

describe('the inverter type of an imported inverter', () => {
  it('is read from its name, the same way the live database was set', () => {
    expect(productRow(old({ name: 'DEYE 5KW 1-Phase Hybrid Inverter' })).technology).toBe('Hybrid');
    expect(productRow(old({ name: 'Growatt 3KW Off Grid Inverter' })).technology).toBe('Off-grid');
    expect(productRow(old({ name: 'DEYE 3.3KW 1-Phase On-Grid string Inverter' })).technology).toBe(
      'On-grid',
    );
  });

  it('also reads the code, as live does: the code alone can say hybrid', () => {
    expect(
      productRow(old({ code: 'DEYE-5K-HYB', name: 'DEYE 5KW 1-Phase Inverter' })).technology,
    ).toBe('Hybrid');
  });

  it('leaves a panel with its own technology', () => {
    const panel = old({
      type_code: 'solar_panel',
      name: 'Adani Hybrid-look panel',
      spec: { wattage: 545, technology: 'topcon', is_dcr: true },
      price: '24',
    });
    expect(productRow(panel).technology).toBe('TOPCon');
  });
});
