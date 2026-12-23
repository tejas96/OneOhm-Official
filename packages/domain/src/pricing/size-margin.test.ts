import { describe, expect, it } from 'vitest';
import { cardProblems } from './card-checks';
import { card } from './costing.fixtures';
import type { CostingCard } from './costing-card';
import { marginForSize, panelArray, withSizeMargin } from './size-margin';

const pricing: CostingCard['pricing'] = {
  mode: 'margin',
  marginBp: 2_000,
  steps: [
    { fromWp: 2_000, marginBp: 1_800 },
    { fromWp: 3_000, marginBp: 1_500 },
  ],
};

describe('margin by size', () => {
  it('uses the highest row the size reaches, with no gap', () => {
    const at = (wp: number) => marginForSize(pricing, wp);
    expect([500, 1_999, 2_000, 2_999, 3_000, 2_000_000].map(at)).toEqual([
      2_000, 2_000, 1_800, 1_800, 1_500, 1_500,
    ]);
  });

  it('uses the one margin when there are no rows', () => {
    const plain = { ...card, pricing: { mode: 'margin', marginBp: 1_700 } } as const;
    expect(marginForSize(plain.pricing, 9_000)).toBe(1_700);
    expect(withSizeMargin(plain, 9_000)).toBe(plain);
  });

  it('leaves only the margin that was used, so another size keeps it', () => {
    const used = withSizeMargin({ ...card, pricing }, 3_050);
    expect(used.pricing).toEqual({ mode: 'margin', marginBp: 1_500 });
    expect(withSizeMargin(used, 1_000).pricing.marginBp).toBe(1_500);
  });

  it('rounds up to whole panels', () => {
    expect(panelArray(3_000, 610)).toEqual({ moduleCount: 5, capacityWp: 3_050 });
  });

  it('refuses rows out of order and margins with no room for a price', () => {
    const steps = [
      { fromWp: 3_000, marginBp: 9_500 },
      { fromWp: 3_000, marginBp: 1_000 },
    ];
    const paths = cardProblems({ ...card, pricing: { ...pricing, steps } }).map((p) =>
      p.path.join('.'),
    );
    expect(paths).toEqual(['pricing.steps.0.marginBp', 'pricing.steps.1.fromWp']);
  });
});
