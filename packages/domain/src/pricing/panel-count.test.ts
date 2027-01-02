import { describe, expect, it } from 'vitest';
import { panelCountFor, panelLimits, sizeForPanels, targetWpWith, withPanel } from './panel-count';
import type { QuoteProduct } from './quote-product';

const panel = (wattageWp: number) => ({ id: `p${wattageWp}`, wattageWp }) as QuoteProduct;

describe('panel count', () => {
  it('rounds a typed size up to whole panels', () => {
    expect(panelCountFor('3', panel(550))).toBe(6);
    expect(panelCountFor('', panel(550))).toBeNull();
    expect(panelCountFor('3', undefined)).toBeNull();
  });

  it('gives back exactly the count that was set, for every panel and count', () => {
    for (let wattage = 300; wattage <= 750; wattage += 5)
      for (let count = 1; count <= 300; count += 1)
        if (panelCountFor(sizeForPanels(count, panel(wattage)), panel(wattage)) !== count)
          throw new Error(`${count} × ${wattage} Wp`);
  });

  it('stays inside the sizes a quotation can have', () => {
    expect(panelLimits(panel(550))).toEqual({ min: 1, max: 3636 });
    expect(panelLimits(panel(400)).min).toBe(2);
    expect(panelLimits(undefined)).toEqual({ min: 1, max: 1 });
  });

  it('keeps a count set by hand when the panel changes, and a typed size otherwise', () => {
    expect(withPanel({ panelCount: 5 }, panel(600))).toMatchObject({
      panelCount: 5,
      targetKw: '3',
    });
    expect(withPanel({ panelCount: null }, panel(600))).not.toHaveProperty('targetKw');
    expect(withPanel({ panelCount: 1 }, panel(400))).toMatchObject({
      panelCount: 2,
      targetKw: '0.8',
    });
  });

  it('compares another panel at the size a switch to it gives', () => {
    expect(targetWpWith({ targetWp: 2_750, panelCount: 5 }, panel(545))).toBe(2_725);
    expect(targetWpWith({ targetWp: 3_000, panelCount: null }, panel(545))).toBe(3_000);
    expect(targetWpWith({ targetWp: 3_000 }, panel(545))).toBe(3_000);
  });
});
