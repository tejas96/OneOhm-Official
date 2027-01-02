import { describe, expect, it } from 'vitest';
import { withKnownCosts } from './hidden-costs';

const crane = {
  kind: 'charge' as const,
  description: 'Crane',
  quantity: 1,
  unit: 'job' as const,
  unitPricePaise: 500_000,
  unitCostPaise: 0,
  reason: 'Fourth floor',
};
const known = [
  { kind: 'charge', description: 'Crane', unitPricePaise: 500_000, unitCostPaise: 400_000 },
];

describe('withKnownCosts', () => {
  it('puts back the cost of a line that did not change', () => {
    expect(withKnownCosts([crane], known)[0]?.unitCostPaise).toBe(400_000);
  });

  it('keeps a new cost that was typed', () => {
    const typed = { ...crane, unitCostPaise: 450_000 };
    expect(withKnownCosts([typed], known)[0]?.unitCostPaise).toBe(450_000);
  });

  it('leaves a changed or a catalog line alone', () => {
    const dearer = { ...crane, unitPricePaise: 600_000 };
    const picked = { ...crane, productId: 'a0000000-0000-4000-8000-000000000001' };
    expect(withKnownCosts([dearer, picked], known).map((line) => line.unitCostPaise)).toEqual([
      0, 0,
    ]);
  });
});
