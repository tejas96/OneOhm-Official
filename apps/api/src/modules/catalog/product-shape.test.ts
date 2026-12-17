import { describe, expect, it } from 'vitest';
import { offCategoryValues } from './product-shape';

describe('values of another category', () => {
  it('gives only the values that must change, and never a null DCR', () => {
    expect(
      offCategoryValues({
        category: 'cable',
        technology: 'TOPCon',
        dcr: true,
        warrantyYears: null,
      }),
    ).toEqual({ technology: null, dcr: false });
    expect(offCategoryValues({ category: 'inverter', technology: 'Hybrid', dcr: false })).toEqual(
      {},
    );
  });
});
