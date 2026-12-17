import { describe, expect, it } from 'vitest';
import {
  CATEGORY_FIELDS,
  CATEGORY_UNITS,
  inverterTypeFromName,
  isProductCategory,
} from './product-categories';

describe('product categories', () => {
  it('gives each category only its own boxes (spec section 3)', () => {
    expect(CATEGORY_FIELDS.panel).toEqual([
      'wattageWp',
      'minWattageWp',
      'maxWattageWp',
      'performanceWarrantyYears',
      'technology',
      'efficiencyBp',
      'warrantyYears',
    ]);
    expect(CATEGORY_FIELDS.inverter).toEqual([
      'ratedW',
      'phase',
      'mpptCount',
      'voltage',
      'technology',
      'efficiencyBp',
      'warrantyYears',
    ]);
    expect(CATEGORY_FIELDS.battery).toEqual([
      'ratedW',
      'capacityWh',
      'technology',
      'warrantyYears',
    ]);
    for (const category of ['structure', 'cable', 'electrical', 'other'] as const)
      expect(CATEGORY_FIELDS[category]).toEqual([]);
  });

  it('starts each category on its usual unit', () => {
    expect(CATEGORY_UNITS).toEqual({
      panel: ['nos'],
      inverter: ['nos'],
      battery: ['nos'],
      structure: ['nos', 'set', 'kg', 'm', 'kW'],
      cable: ['m', 'lot'],
      electrical: ['nos', 'set', 'lot'],
      other: ['nos', 'pair', 'set', 'm', 'kg', 'lot'],
    });
  });

  it('sells goods only: services are priced in the rate card', () => {
    expect(isProductCategory('cable')).toBe(true);
    for (const service of ['installation', 'transport', 'liaisoning'])
      expect(isProductCategory(service)).toBe(false);
  });

  it('reads the inverter type from real names', () => {
    expect(inverterTypeFromName('DEYE 10KW 3-Phase Hybrid- Storage -16kwh')).toBe('Hybrid');
    expect(inverterTypeFromName('INV-HYB-5K')).toBe('Hybrid');
    expect(inverterTypeFromName('Off-grid inverter 3 kW')).toBe('Off-grid');
    expect(inverterTypeFromName('TATA -5KW')).toBe('On-grid');
  });
});
