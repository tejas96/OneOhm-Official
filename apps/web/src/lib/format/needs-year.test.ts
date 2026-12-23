import { describe, expect, it } from 'vitest';
import { needsYear } from './needs-year';

const NOW = new Date('2026-12-22T06:00:00Z');
const DAY = { day: 'numeric', month: 'short' };
const check = (options: object | undefined, ...dates: string[]) =>
  needsYear(
    options,
    dates.map((date) => new Date(date)),
    NOW,
    'Asia/Kolkata',
  );

describe('needsYear', () => {
  it('leaves a day of this year short', () => {
    expect(check(DAY, '2026-05-05')).toBe(false);
  });

  it('asks for the year on a day of another year', () => {
    expect(check(DAY, '2019-01-01')).toBe(true);
    expect(check(DAY, '2027-06-01')).toBe(true);
  });

  it('reads the year in India: late 31 December in London is next year here', () => {
    expect(check(DAY, '2026-12-31T20:00:00Z')).toBe(true);
  });

  it('looks at both ends of a range', () => {
    expect(check(DAY, '2026-12-30', '2027-01-02')).toBe(true);
  });

  it('leaves options that show no day, or already show a year', () => {
    expect(check({ month: 'short' }, '2019-01-01')).toBe(false);
    expect(check({ hour: 'numeric' }, '2019-01-01')).toBe(false);
    expect(check({ ...DAY, year: '2-digit' }, '2019-01-01')).toBe(false);
    expect(check(undefined, '2019-01-01')).toBe(false);
  });
});
