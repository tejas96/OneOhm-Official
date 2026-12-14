import type { Product } from '@oneohm/api-contracts';
import { productWarnings } from '@oneohm/domain';
import { describe, expect, it } from 'vitest';
import {
  BLANK_DRAFT,
  changeCategory,
  createBody,
  draftFrom,
  draftProblems,
  updateBody,
  warnedDraft,
} from './product-draft';

const saved: Product = {
  id: '00000000-0000-4000-8000-000000000001',
  version: 3,
  sku: 'WAAREE-610',
  name: 'Waaree TOPCon DCR 600-620Wp',
  brand: 'Waaree',
  category: 'panel',
  unit: 'nos',
  wattageWp: 610,
  minWattageWp: 600,
  maxWattageWp: 620,
  performanceWarrantyYears: 30,
  ratedW: null,
  capacityWh: null,
  phase: null,
  mpptCount: null,
  voltage: null,
  technology: 'TOPCon',
  efficiencyBp: 2_230,
  warrantyYears: 12,
  dcr: true,
  pricePaise: 15_250_00,
  costPaise: 13_000_00,
  taxRateBp: 500,
  hsnSac: null,
  modelNumber: null,
  description: null,
  datasheet: null,
  active: true,
};

describe('a product draft', () => {
  it('starts empty, so nothing is saved by accident', () => {
    expect(BLANK_DRAFT).toMatchObject({
      category: 'panel',
      unit: 'nos',
      dcr: null,
      pricePaise: null,
      costPaise: null,
      taxRateBp: 500,
    });
  });

  it('changing the category clears the old values and sets unit and GST', () => {
    const panel = {
      ...BLANK_DRAFT,
      name: 'A',
      brand: 'B',
      sku: 'C',
      pricePaise: 100,
      wattageWp: 550,
      dcr: true,
      technology: 'TOPCon',
      efficiencyBp: 2_150,
      warrantyYears: 12,
    };
    expect(changeCategory(panel, 'cable')).toMatchObject({
      name: 'A',
      brand: 'B',
      sku: 'C',
      pricePaise: 100,
      unit: 'm',
      taxRateBp: null,
      wattageWp: null,
      technology: null,
      efficiencyBp: null,
      warrantyYears: null,
    });
    // Also between categories that share a box: a panel technology is not an inverter type.
    expect(changeCategory(panel, 'inverter')).toMatchObject({
      technology: null,
      efficiencyBp: null,
      warrantyYears: null,
      taxRateBp: 500,
    });
    expect(changeCategory(changeCategory(panel, 'cable'), 'panel').dcr).toBeNull();
    expect(changeCategory(panel, 'panel')).toBe(panel);
  });

  it('gives a saved product its details back when the category was changed by mistake', () => {
    const away = changeCategory(draftFrom(saved), 'cable', saved);
    expect(away.technology).toBeNull();
    expect(changeCategory(away, 'panel', saved)).toEqual(draftFrom(saved));
  });

  it('does not keep the HSN code of another category, and brings the saved one back', () => {
    const coded = { ...saved, hsnSac: '85414300' };
    const away = changeCategory(draftFrom(coded), 'cable', coded);
    expect(away.hsnSac).toBeNull();
    expect(changeCategory(away, 'panel', coded).hsnSac).toBe('85414300');
  });

  it('names every problem at once', () => {
    expect(Object.keys(draftProblems(BLANK_DRAFT)).sort()).toEqual([
      'brand',
      'dcr',
      'name',
      'pricePaise',
      'sku',
      'wattageWp',
    ]);
    expect(draftProblems({ ...BLANK_DRAFT, taxRateBp: null })).toHaveProperty('taxRateBp');
    expect(draftProblems({ ...BLANK_DRAFT, pricePaise: 0 })).toHaveProperty('pricePaise');
    expect(draftProblems(draftFrom(saved))).toEqual({});
    // Not for quotations: no price and no size needed, so an old product can be archived.
    expect(Object.keys(draftProblems({ ...BLANK_DRAFT, active: false })).sort()).toEqual([
      'brand',
      'dcr',
      'name',
      'sku',
    ]);
  });

  it('shows a cost that was never set as empty, and stores it as 0', () => {
    const noCost = { ...saved, costPaise: 0 };
    expect(draftFrom(noCost).costPaise).toBeNull();
    expect(updateBody(draftFrom(noCost), noCost)).toMatchObject({ costPaise: 0, version: 3 });
  });

  it('sends the category only when it changed, so an old service product can be archived', () => {
    const transport: Product = { ...saved, category: 'transport' };
    expect(updateBody({ ...draftFrom(transport), active: false }, transport)).not.toHaveProperty(
      'category',
    );
    expect(updateBody(changeCategory(draftFrom(saved), 'cable'), saved)).toHaveProperty(
      'category',
      'cable',
    );
  });

  it('sends a new product without the values of another category', () => {
    const body = createBody({ ...draftFrom(saved), category: 'cable', unit: 'm', pricePaise: 60 });
    expect(body).toMatchObject({
      category: 'cable',
      wattageWp: null,
      dcr: false,
      technology: null,
    });
    expect(body).not.toHaveProperty('version');
    expect(() => createBody({ ...draftFrom(saved), category: 'transport' })).toThrow();
  });

  it('sees a copy of an inverter that a person adds again', () => {
    const inverter: Product = {
      ...saved,
      id: '00000000-0000-4000-8000-000000000002',
      category: 'inverter',
      name: 'Goodwe 5KW 1-Phase On-Grid Inverter',
      brand: 'Goodwe',
      sku: 'INV-1',
      wattageWp: null,
      minWattageWp: null,
      maxWattageWp: null,
      performanceWarrantyYears: null,
      ratedW: 5_000,
      phase: 'single',
      technology: 'On-grid',
      efficiencyBp: null,
      dcr: false,
      pricePaise: 31_800_00,
      costPaise: 0,
    };
    const typed = {
      ...changeCategory(BLANK_DRAFT, 'inverter'),
      name: inverter.name,
      brand: inverter.brand,
      sku: 'INV-2',
      ratedW: 5_000,
      phase: 'single' as const,
      technology: 'On-grid',
      pricePaise: 31_800_00,
    };
    expect(productWarnings(warnedDraft(typed, null), [inverter])).toEqual([
      { code: 'duplicate', values: { sku: 'INV-1' } },
    ]);
  });

  it('never calls a product a copy of itself', () => {
    expect(productWarnings(warnedDraft(draftFrom(saved), saved), [saved])).toEqual([]);
    expect(
      productWarnings(warnedDraft(draftFrom(saved), null), [saved]).map(({ code }) => code),
    ).toEqual(['duplicate']);
  });
});
