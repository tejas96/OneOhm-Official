import { describe, expect, it } from 'vitest';
import { quoteFormChecks } from './quote-checks';
import { EMPTY_QUOTE } from './quote-form';

const form = { ...EMPTY_QUOTE, sizeKw: '3' };

describe('quoteFormChecks', () => {
  it('passes a usual quote, and a size typed with a comma', () => {
    expect(quoteFormChecks(form)).toEqual({});
    expect(quoteFormChecks({ ...form, sizeKw: '3,3' })).toEqual({});
  });
  it('flags floors, distance and size outside what the server takes', () => {
    const checks = quoteFormChecks({ ...form, floors: '41', distanceKm: '1001', sizeKw: '0.1' });
    expect(Object.keys(checks).sort()).toEqual(['distanceKm', 'floors', 'targetWp']);
  });
  it('does not ask a ground mount for floors', () => {
    expect(quoteFormChecks({ ...form, floors: '', structure: 'ground_mount' })).toEqual({});
    expect(quoteFormChecks({ ...form, floors: '' })).toHaveProperty('floors');
  });
  it('flags a cable length or discount that is not a number', () => {
    const checks = quoteFormChecks({ ...form, dcCableMeters: '0', discount: '1.2.3' });
    expect(Object.keys(checks).sort()).toEqual(['dcCableMeters', 'discountPaise']);
  });
  it('asks a society for at least one household once typed', () => {
    expect(quoteFormChecks({ ...form, category: 'society', households: '0' })).toHaveProperty(
      'households',
    );
    expect(quoteFormChecks({ ...form, households: '0' })).toEqual({});
  });
});
