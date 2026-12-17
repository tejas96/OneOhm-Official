import { describe, expect, it } from 'vitest';
import { rateLinesUsing, rateProductProblem } from './rate-products';

const lines = [
  { label: 'DC cable', kind: 'cable', unit: 'm', productId: 'dc' },
  { label: 'Labour', kind: 'labour', unit: 'day', productId: null },
  { label: 'AC cable', kind: 'cable', unit: 'm', productId: 'ac' },
] as const;
const cable = { active: true, category: 'cable', unit: 'm' } as const;
const dc = { id: 'dc', ...cable };
const ac = { id: 'ac', ...cable };

describe('rateProductProblem', () => {
  it('names the first rate line whose product is missing or archived', () => {
    expect(rateProductProblem(lines, [dc])).toEqual({ index: 2, reason: 'missing' });
    expect(rateProductProblem(lines, [dc, { ...ac, active: false }])).toEqual({
      index: 2,
      reason: 'archived',
    });
  });

  it('names a product of another kind, or one counted in another unit', () => {
    expect(rateProductProblem(lines, [{ ...dc, category: 'transport' }, ac])).toEqual({
      index: 0,
      reason: 'category',
    });
    expect(rateProductProblem(lines, [dc, { ...ac, unit: 'lot' }])).toEqual({
      index: 2,
      reason: 'unit',
    });
  });

  it('finds nothing when every linked product is in use', () => {
    expect(rateProductProblem(lines, [dc, ac])).toBeNull();
  });
});

describe('rateLinesUsing', () => {
  it('lists the rate lines linked to a product', () => {
    expect(rateLinesUsing(lines, 'ac')).toEqual(['AC cable']);
  });
});
