import { describe, expect, it } from 'vitest';
import { cardProblems } from './card-checks';
import { cardWarnings } from './card-warnings';
import { card, inverter, panel, rupees, site } from './costing.fixtures';
import type { CostingCard, RateLine } from './costing-card';
import { costForSize, withSizeCosts } from './size-cost';
import { designSystem } from './system-bom';

const steps = [
  { fromWp: 7_000, costPaise: rupees(17_800) },
  { fromWp: 15_000, costPaise: rupees(22_700) },
];
const withLine = (key: string, change: Partial<RateLine>): CostingCard => ({
  ...card,
  rateLines: card.rateLines.map((line) => (line.key === key ? { ...line, ...change } : line)),
});
const stepped = withLine('earthing', { steps });
const costOf = (rates: CostingCard, key: string, targetWp: number, floors = 3) =>
  designSystem({
    targetWp,
    panel,
    inverters: [{ product: inverter, quantity: 1 }],
    site: { ...site, floors },
    rates,
  }).lines.find((line) => line.key === key)?.unitCostPaise;

describe('cost by size', () => {
  it('uses the highest row the size reaches, else the cost of the rate', () => {
    const line = { costPaise: rupees(8_500), steps };
    expect([500, 6_999, 7_000, 14_999, 15_000, 500_000].map((wp) => costForSize(line, wp))).toEqual(
      [8_500, 8_500, 17_800, 17_800, 22_700, 22_700].map(rupees),
    );
    expect(costForSize({ costPaise: 5 }, 9_000)).toBe(5);
  });

  it('prices a system with the cost of its real size', () => {
    expect(costOf(stepped, 'earthing', 3_000)).toBe(rupees(6_500));
    expect(costOf(stepped, 'earthing', 7_000)).toBe(rupees(17_800));
    // 6.9 kW asked is 13 panels of 545 W: 7.085 kW.
    expect(costOf(stepped, 'earthing', 6_900)).toBe(rupees(17_800));
  });

  it('leaves a rate that sells a product at the cost of the product', () => {
    const linked = withLine('dc_4', { steps });
    expect(withSizeCosts(linked, 20_000).rateLines).toEqual(linked.rateLines);
  });

  it('refuses rows out of order', () => {
    const wrong = withLine('earthing', {
      steps: [{ fromWp: 0, costPaise: 1 }, ...steps, ...steps.slice(0, 1)],
    });
    expect(cardProblems(wrong).map((problem) => problem.path.join('.'))).toEqual([
      'rateLines.7.steps.0.fromWp',
      'rateLines.7.steps.3.fromWp',
    ]);
  });

  it('warns when one size has no cost, or a cost above the typed price', () => {
    const codes = (rates: CostingCard) =>
      cardWarnings(rates, { productsWithoutCost: 0 }).map(
        (entry) => `${entry.code}: ${entry.label}`,
      );
    const free = withLine('earthing', { steps: [{ fromWp: 7_000, costPaise: 0 }] });
    expect(codes({ ...free, pricing: { mode: 'margin', marginBp: 2_000 } })).toEqual([
      'margin_no_cost: earthing',
    ]);
    // The fixture sells earthing at 9,000.
    expect(codes(stepped)).toEqual(['below_cost: earthing']);
  });
});

describe('an item on every job from a floor up', () => {
  const upper = {
    ...card,
    jobItems: [...card.jobItems, { rate: 'helper', per: 'kw' as const, qty: 2, fromFloor: 1 }],
    sites: { ...card.sites, aluminium_rail: { ...card.sites.aluminium_rail, crew: [] } },
  };

  it('is charged from that floor, and not on the ground floor', () => {
    expect(costOf(upper, 'helper', 3_000, 0)).toBeUndefined();
    expect(costOf(upper, 'helper', 3_000, 1)).toBe(rupees(550));
  });

  it('does not count as the labour of a ground-floor job', () => {
    const labels = cardWarnings(upper, { productsWithoutCost: 0 })
      .filter((entry) => entry.code === 'no_labour')
      .map((entry) => entry.label);
    expect(labels).toEqual(['Aluminium rail']);
  });
});
