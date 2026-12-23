import { describe, expect, it } from 'vitest';
import { otherYear } from './calendar-date';

describe('otherYear', () => {
  it('asks for the year only when it is not this year', () => {
    expect(otherYear('2026-05-05', '2026-12-23')).toEqual({});
    expect(otherYear('1990-05-05', '2026-12-23')).toEqual({ year: 'numeric' });
    expect(otherYear('2027-01-02', '2026-12-23')).toEqual({ year: 'numeric' });
  });
});
