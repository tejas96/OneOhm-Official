import { describe, expect, it } from 'vitest';
import {
  panelWattageText,
  phaseMismatch,
  productFieldProblems,
  productShapeProblems,
  wattageOutsideRange,
  withCategoryFields,
} from './product-fields';

describe('product specification fields', () => {
  it('keeps the panel wattage inside its range', () => {
    expect(
      productFieldProblems({
        category: 'panel',
        wattageWp: 610,
        minWattageWp: 600,
        maxWattageWp: 620,
      }),
    ).toEqual({});
    expect(
      productFieldProblems({ category: 'panel', minWattageWp: 620, maxWattageWp: 600 }),
    ).toHaveProperty('maxWattageWp');
    expect(
      productFieldProblems({ category: 'panel', wattageWp: 590, minWattageWp: 600 }),
    ).toHaveProperty('minWattageWp');
    expect(
      productFieldProblems({ category: 'panel', wattageWp: 630, maxWattageWp: 620 }),
    ).toHaveProperty('maxWattageWp');
  });

  it('needs the performance warranty at least the product warranty', () => {
    expect(
      productFieldProblems({ category: 'panel', warrantyYears: 12, performanceWarrantyYears: 30 }),
    ).toEqual({});
    expect(
      productFieldProblems({ category: 'panel', warrantyYears: 12, performanceWarrantyYears: 10 }),
    ).toHaveProperty('performanceWarrantyYears');
  });

  it('ignores panel fields on other categories', () => {
    expect(
      productFieldProblems({ category: 'inverter', minWattageWp: 620, maxWattageWp: 600 }),
    ).toEqual({});
  });

  it('clears the fields another category uses', () => {
    const inverter = withCategoryFields({
      category: 'inverter',
      minWattageWp: 600,
      maxWattageWp: 620,
      performanceWarrantyYears: 30,
      phase: 'single' as const,
      mpptCount: 2,
      voltage: '230 V',
    });
    expect(inverter).toMatchObject({
      minWattageWp: null,
      maxWattageWp: null,
      performanceWarrantyYears: null,
      phase: 'single',
      mpptCount: 2,
    });
    const panel = withCategoryFields({
      category: 'panel',
      minWattageWp: 600,
      phase: 'three' as const,
      mpptCount: 2,
      voltage: '415 V',
    });
    expect(panel).toMatchObject({ minWattageWp: 600, phase: null, mpptCount: null, voltage: null });
  });

  it('shows a panel range as "600–620 Wp"', () => {
    expect(panelWattageText({ wattageWp: 610, minWattageWp: 600, maxWattageWp: 620 })).toBe(
      '600–620 Wp',
    );
    expect(panelWattageText({ wattageWp: 610 })).toBe('610 Wp');
    expect(panelWattageText({ wattageWp: null })).toBe('');
  });

  it('warns only when both phases are known and differ', () => {
    expect(phaseMismatch('single', 'three')).toBe(true);
    expect(phaseMismatch('three', 'three')).toBe(false);
    expect(phaseMismatch(null, 'three')).toBe(false);
    expect(phaseMismatch('single', undefined)).toBe(false);
  });

  it('warns when a recorded wattage is outside the quoted range', () => {
    const panel = { minWattageWp: 600, maxWattageWp: 620 };
    expect(wattageOutsideRange('610', panel)).toBe(false);
    expect(wattageOutsideRange('590', panel)).toBe(true);
    expect(wattageOutsideRange(625, panel)).toBe(true);
    expect(wattageOutsideRange('abc', panel)).toBe(false);
    expect(wattageOutsideRange('590', {})).toBe(false);
  });

  it('clears every box the category does not have, and DCR off panels', () => {
    const filled = {
      wattageWp: 550,
      ratedW: 5_000,
      technology: 'TOPCon',
      efficiencyBp: 2_150,
      warrantyYears: 12,
      dcr: true,
    };
    expect(withCategoryFields({ ...filled, category: 'cable' })).toMatchObject({
      wattageWp: null,
      ratedW: null,
      technology: null,
      efficiencyBp: null,
      warrantyYears: null,
      dcr: false,
    });
    expect(withCategoryFields({ ...filled, category: 'transport' })).toMatchObject({
      technology: null,
      efficiencyBp: null,
    });
    expect(withCategoryFields({ ...filled, category: 'panel' })).toMatchObject({
      wattageWp: 550,
      technology: 'TOPCon',
      dcr: true,
      ratedW: null,
    });
  });
});

describe('what a product still needs', () => {
  const missing = (product: Parameters<typeof productShapeProblems>[0]) =>
    Object.keys(productShapeProblems(product)).sort();

  it('names everything together', () => {
    expect(missing({ category: 'inverter', unit: 'kW', ratedW: 5, technology: 'TOPCon' })).toEqual([
      'phase',
      'ratedW',
      'technology',
      'unit',
    ]);
    expect(missing({ category: 'battery', unit: 'nos' })).toEqual(['capacityWh', 'ratedW']);
    expect(missing({ category: 'battery', unit: 'nos', ratedW: 5, capacityWh: 10_000 })).toEqual([
      'ratedW',
    ]);
    expect(missing({ category: 'panel', unit: 'nos' })).toEqual(['wattageWp']);
  });

  it('needs both ends of a wattage range, or none', () => {
    const panel = { category: 'panel', unit: 'nos', wattageWp: 550 };
    expect(missing({ ...panel, minWattageWp: 530 })).toEqual(['maxWattageWp']);
    expect(missing({ ...panel, maxWattageWp: 560 })).toEqual(['minWattageWp']);
    expect(missing({ ...panel, minWattageWp: 530, maxWattageWp: 560 })).toEqual([]);
    expect(missing(panel)).toEqual([]);
  });

  it('accepts complete products, and asks nothing more of cables', () => {
    expect(missing({ category: 'cable', unit: 'm' })).toEqual([]);
    expect(
      missing({
        category: 'inverter',
        unit: 'nos',
        ratedW: 3_300,
        phase: 'single',
        technology: 'Hybrid',
      }),
    ).toEqual([]);
  });

  it('refuses an inverter type as a panel or battery technology', () => {
    expect(
      missing({ category: 'panel', unit: 'nos', wattageWp: 550, technology: 'Hybrid' }),
    ).toEqual(['technology']);
    expect(
      missing({
        category: 'battery',
        unit: 'nos',
        ratedW: 5_000,
        capacityWh: 10_000,
        technology: 'On-grid',
      }),
    ).toEqual(['technology']);
  });
});
