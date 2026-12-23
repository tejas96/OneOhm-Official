import { describe, expect, it } from 'vitest';
import { EMPTY_LEAD, newLeadProblems, sizeWpOf } from './new-lead-checks';

const good = { ...EMPTY_LEAD, name: 'Asha', phone: '98234 00000', city: 'Sangli' };

describe('new lead checks', () => {
  it('reads a size in kW', () => {
    expect(sizeWpOf('')).toBeNull();
    expect(sizeWpOf('4,5')).toBe(4500);
    expect(sizeWpOf('big')).toBeUndefined();
    expect(sizeWpOf('0')).toBeUndefined();
  });

  it('asks for the name, number and town', () => {
    expect(newLeadProblems(good)).toEqual({});
    expect(Object.keys(newLeadProblems(EMPTY_LEAD))).toEqual(['name', 'phone', 'city']);
  });

  it('refuses a size nobody installs', () => {
    expect(newLeadProblems({ ...good, size: '999999' }).estimatedWp).toBe(
      'Enter 2,000 kW or less.',
    );
    expect(newLeadProblems({ ...good, size: '2000' })).toEqual({});
  });
});
