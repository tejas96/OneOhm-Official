import { describe, expect, it } from 'vitest';
import {
  panelWattageText,
  phaseMismatch,
  productFieldProblems,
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
});
