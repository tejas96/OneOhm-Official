import type { LeaveBalance, LeaveImpact } from '@oneohm/api-contracts';
import type { DatabaseExecutor, leaveRequests } from '@oneohm/database';
import {
  leaveHalfDays,
  leaveIsPaid,
  leaveWithin,
  leaveYear,
  leaveYearsOf,
  type WorkforcePolicy,
} from '@oneohm/domain';
import { holidaysBetween } from './holiday-days';

type LeaveRow = typeof leaveRequests.$inferSelect;

/**
 * Allowance, used (approved) and waiting (pending) per kind of leave, for one year. Leave
 * across New Year takes from each year only the days that fall in it.
 */
export function balancesOf(
  policy: WorkforcePolicy,
  rows: readonly LeaveRow[],
  year: string,
  holidays: readonly string[],
): LeaveBalance[] {
  const sum = (key: string, status: LeaveRow['status']) =>
    rows
      .filter((row) => row.leaveType === key && row.status === status)
      .reduce(
        (total, row) => total + leaveWithin(row, leaveYear(year), policy.weeklyOff, holidays),
        0,
      );
  return policy.leaveTypes.map((type) => ({
    leaveType: type.key,
    label: type.label,
    allowedHalfDays: type.daysPerYear * 2,
    paid: leaveIsPaid(type),
    usedHalfDays: sum(type.key, 'approved'),
    pendingHalfDays: sum(type.key, 'pending'),
  }));
}

/** The holidays inside leave that crosses New Year: only that leave is counted again. */
export async function crossYearHolidays(
  db: DatabaseExecutor,
  rows: readonly LeaveRow[],
): Promise<string[]> {
  const crossing = rows.filter((row) => row.fromDate.slice(0, 4) !== row.toDate.slice(0, 4));
  const from = crossing.map((row) => row.fromDate).sort()[0];
  const to = crossing
    .map((row) => row.toDate)
    .sort()
    .at(-1);
  if (!from || !to) return [];
  return (await holidaysBetween(db, from, to)).map((holiday) => holiday.day);
}

/** What a new stretch of leave takes from each year it touches, and what is left there. */
export function yearsTaken(
  policy: WorkforcePolicy,
  own: readonly LeaveRow[],
  window: { leaveType: string; fromDate: string; toDate: string; halfDay: boolean },
  /** Holidays inside the window, and inside the person's other leave across New Year. */
  holidays: readonly string[],
): LeaveImpact['years'] {
  return leaveYearsOf(window.fromDate, window.toDate).map((year) => {
    const { from, to } = leaveYear(year);
    const halfDays = leaveHalfDays({
      from: window.fromDate > from ? window.fromDate : from,
      to: window.toDate < to ? window.toDate : to,
      halfDay: window.halfDay,
      weeklyOff: policy.weeklyOff,
      holidays,
    });
    const balance = balancesOf(policy, own, year, holidays).find(
      (entry) => entry.leaveType === window.leaveType,
    );
    const left = balance
      ? balance.allowedHalfDays - balance.usedHalfDays - balance.pendingHalfDays
      : 0;
    return { year: Number(year), halfDays, balanceAfterHalfDays: left - halfDays };
  });
}
