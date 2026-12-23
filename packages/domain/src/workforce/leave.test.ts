import { describe, expect, it } from 'vitest';
import { leaveStartProblem, leaveWithin, leaveYear, leaveYearsOf } from './leave';

describe('leave across New Year', () => {
  // Wed 30 Dec 2026 to Sat 2 Jan 2027, Sundays off.
  const leave = { fromDate: '2026-12-30', toDate: '2027-01-02', halfDay: false, halfDays: 8 };

  it('takes from each year only its own days', () => {
    expect(leaveWithin(leave, leaveYear('2026'), [0])).toBe(4);
    expect(leaveWithin(leave, leaveYear('2027'), [0])).toBe(4);
    expect(leaveWithin(leave, leaveYear('2027'), [0], ['2027-01-01'])).toBe(2);
    expect(leaveWithin(leave, leaveYear('2028'), [0])).toBe(0);
  });

  it('knows which years a stretch touches', () => {
    expect(leaveYearsOf('2026-12-30', '2027-01-02')).toEqual(['2026', '2027']);
    expect(leaveYearsOf('2026-12-01', '2026-12-02')).toEqual(['2026']);
  });
});

describe('leaveStartProblem', () => {
  const today = '2026-12-23';
  const start = (fromDate: string, emergency: boolean, joinedOn: string | null = null) =>
    leaveStartProblem({ fromDate, emergency }, today, joinedOn);

  it('asks for planned leave ahead', () => {
    expect(start('2026-12-23', false)).toBe('planned_too_late');
    expect(start('2026-12-24', false)).toBeNull();
  });

  it('takes emergency leave up to 30 days back, never before joining', () => {
    expect(start('2026-11-23', true)).toBeNull();
    expect(start('2026-11-22', true)).toBe('too_long_ago');
    expect(start('2020-12-01', true, '2025-01-01')).toBe('before_joining');
    expect(start('2026-12-10', true, '2026-12-15')).toBe('before_joining');
  });
});
