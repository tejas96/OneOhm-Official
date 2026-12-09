import { describe, expect, it } from 'vitest';
import { DEFAULT_WARRANTY_POLICY, policyWithProduct, warrantyFor } from './warranty';

describe('product warranty years over the Settings years', () => {
  it('uses the panel product’s performance years when set', () => {
    const policy = policyWithProduct(DEFAULT_WARRANTY_POLICY, 'panel', {
      years: 12,
      performanceYears: 30,
    });
    expect(warrantyFor('panel', '2026-11-01', policy)).toEqual({
      startsOn: '2026-11-01',
      endsOn: '2038-10-31',
      performanceEndsOn: '2056-10-31',
    });
  });

  it('keeps the Settings performance years when the product has none', () => {
    const policy = policyWithProduct(DEFAULT_WARRANTY_POLICY, 'panel', {
      years: 12,
      performanceYears: null,
    });
    expect(warrantyFor('panel', '2026-11-01', policy).performanceEndsOn).toBe('2051-10-31');
    expect(policyWithProduct(DEFAULT_WARRANTY_POLICY, 'panel', {})).toBe(DEFAULT_WARRANTY_POLICY);
  });

  it('never gives a performance warranty to other kinds', () => {
    const policy = policyWithProduct(DEFAULT_WARRANTY_POLICY, 'inverter', {
      years: 8,
      performanceYears: 30,
    });
    expect(warrantyFor('inverter', '2026-11-01', policy)).toEqual({
      startsOn: '2026-11-01',
      endsOn: '2034-10-31',
      performanceEndsOn: null,
    });
  });
});
