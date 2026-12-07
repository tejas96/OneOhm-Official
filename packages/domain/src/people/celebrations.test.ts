import { describe, expect, it } from 'vitest';
import { nextOccurrence, upcomingCelebrations } from './celebrations';

describe('nextOccurrence', () => {
  it('is this year when still ahead, else next year', () => {
    expect(nextOccurrence('1990-12-10', '2026-12-07')).toBe('2026-12-10');
    expect(nextOccurrence('1990-12-07', '2026-12-07')).toBe('2026-12-07');
    expect(nextOccurrence('1990-01-02', '2026-12-30')).toBe('2027-01-02');
  });
  it('moves 29 February to the 28th outside leap years', () => {
    expect(nextOccurrence('2000-02-29', '2027-02-01')).toBe('2027-02-28');
    expect(nextOccurrence('2000-02-29', '2028-02-01')).toBe('2028-02-29');
  });
});

describe('upcomingCelebrations', () => {
  const today = '2026-12-28';
  it('lists birthdays and anniversaries in the next 7 days, soonest first', () => {
    const list = upcomingCelebrations(
      [
        { userId: 'a', dateOfBirth: '1990-01-03', joinedOn: null },
        { userId: 'b', dateOfBirth: '1992-12-28', joinedOn: '2023-12-30' },
        { userId: 'c', dateOfBirth: '1992-01-05', joinedOn: '2026-12-28' },
      ],
      today,
    );
    expect(list).toEqual([
      { userId: 'b', kind: 'birthday', date: '2026-12-28', daysAway: 0, years: null },
      { userId: 'b', kind: 'work_anniversary', date: '2026-12-30', daysAway: 2, years: 3 },
      { userId: 'a', kind: 'birthday', date: '2027-01-03', daysAway: 6, years: null },
    ]);
  });
  it('skips a first year and a future joining day', () => {
    expect(
      upcomingCelebrations([{ userId: 'x', dateOfBirth: null, joinedOn: '2026-12-29' }], today),
    ).toEqual([]);
  });
});
