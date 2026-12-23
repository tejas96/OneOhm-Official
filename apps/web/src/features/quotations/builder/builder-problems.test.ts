import { describe, expect, it } from 'vitest';
import { builderProblems } from './builder-problems';
import { EMPTY_BUILDER } from './builder-state';

const problems = (over: Partial<typeof EMPTY_BUILDER>) =>
  builderProblems({ ...EMPTY_BUILDER, ...over });

describe('builderProblems (QA A-30)', () => {
  it('has nothing to say about a form nobody filled in yet', () => {
    expect(problems({})).toEqual({});
  });

  it.each(['0', '0.1', '99999', '5.5.5'])('says the size %s cannot be right', (targetKw) => {
    expect(problems({ targetKw })).toEqual({ targetWp: 'size' });
  });

  it('takes the smallest and the largest size', () => {
    expect(problems({ targetKw: '0.5' })).toEqual({});
    expect(problems({ targetKw: '2000' })).toEqual({});
  });

  it('names an emptied or impossible box', () => {
    expect(problems({ floors: '' })).toEqual({ floors: 'floors' });
    expect(problems({ floors: '99' })).toEqual({ floors: 'floors' });
    expect(problems({ distanceKm: '' })).toEqual({ distanceKm: 'distance' });
    expect(problems({ inverters: [{ productId: 'i', quantity: '0' }] })).toEqual({
      inverters: 'inverters',
    });
  });
});
