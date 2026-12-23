import { addDays, daysBetween } from '@oneohm/shared';

/**
 * Leave counted in half days, so a half day is exact: the working days from `from` to
 * `to` (inclusive), skipping weekly offs and the business's holidays (Settings → Working
 * time & holidays). A one-day half-day request counts as one half.
 */
export function leaveHalfDays(input: {
  readonly from: string;
  readonly to: string;
  readonly halfDay: boolean;
  readonly weeklyOff: readonly number[];
  /** Holiday dates (YYYY-MM-DD); a holiday is never a day of leave. */
  readonly holidays?: readonly string[];
}): number {
  const holidays = new Set(input.holidays ?? []);
  const span = daysBetween(input.from, input.to);
  if (span < 0) return 0;
  let working = 0;
  for (let offset = 0; offset <= span; offset += 1) {
    const date = addDays(input.from, offset);
    const day = new Date(`${date}T00:00:00Z`).getUTCDay();
    if (!input.weeklyOff.includes(day) && !holidays.has(date)) working += 1;
  }
  if (input.halfDay && span === 0 && working === 1) return 1;
  return working * 2;
}

/**
 * The half days of a leave that fall inside a window (a report's month, a leave year). A leave
 * wholly inside keeps the half days it was approved with; one across the edge counts its
 * working days inside.
 */
export function leaveWithin(
  leave: {
    readonly fromDate: string;
    readonly toDate: string;
    readonly halfDay: boolean;
    readonly halfDays: number;
  },
  window: { readonly from: string; readonly to: string },
  weeklyOff: readonly number[],
  holidays: readonly string[] = [],
): number {
  if (leave.toDate < window.from || leave.fromDate > window.to) return 0;
  if (leave.fromDate >= window.from && leave.toDate <= window.to) return leave.halfDays;
  return leaveHalfDays({
    from: leave.fromDate > window.from ? leave.fromDate : window.from,
    to: leave.toDate < window.to ? leave.toDate : window.to,
    halfDay: leave.halfDay,
    weeklyOff,
    holidays,
  });
}

/** The first and last day of a leave year ("2027"): each year has its own allowance. */
export const leaveYear = (year: string) => ({ from: `${year}-01-01`, to: `${year}-12-31` });

/** The leave years a stretch of days touches: 30 Dec to 2 Jan takes from two. */
export function leaveYearsOf(from: string, to: string): string[] {
  const years: string[] = [];
  for (let year = Number(from.slice(0, 4)); year <= Number(to.slice(0, 4)); year += 1)
    years.push(String(year));
  return years;
}

/** Emergency leave is written down afterwards, but not for a day long gone. */
export const EMERGENCY_LEAVE_BACK_DAYS = 30;

export type LeaveStartProblem = 'planned_too_late' | 'before_joining' | 'too_long_ago';

/** Why leave cannot start on this day; null when it can. */
export function leaveStartProblem(
  leave: { readonly fromDate: string; readonly emergency: boolean },
  today: string,
  joinedOn: string | null,
): LeaveStartProblem | null {
  // QA F6: planned leave is asked for ahead; today or a day gone is emergency leave.
  if (!leave.emergency && leave.fromDate <= today) return 'planned_too_late';
  if (joinedOn && leave.fromDate < joinedOn) return 'before_joining';
  if (leave.fromDate < addDays(today, -EMERGENCY_LEAVE_BACK_DAYS)) return 'too_long_ago';
  return null;
}

/** Whether two inclusive date ranges share a day. */
export function dateRangesOverlap(
  a: { readonly from: string; readonly to: string },
  b: { readonly from: string; readonly to: string },
): boolean {
  return a.from <= b.to && b.from <= a.to;
}

export interface BackupCandidate {
  readonly userId: string;
  readonly fullName: string;
  /** Role keys the person holds. */
  readonly roleKeys: readonly string[];
  readonly openTasks: number;
  /** Already away for part of the window. */
  readonly onLeave: boolean;
}

/**
 * Who can cover: people who share a role with the tasks being handed over, not away
 * themselves, least loaded first (PRD 4.6, Flow E).
 */
export function suggestBackups(
  taskRoleKeys: readonly string[],
  candidates: readonly BackupCandidate[],
  limit = 3,
): BackupCandidate[] {
  const wanted = new Set(taskRoleKeys);
  return candidates
    .filter((person) => !person.onLeave)
    .map((person) => ({
      person,
      shared: person.roleKeys.filter((role) => wanted.has(role)).length,
    }))
    .filter(({ shared }) => wanted.size === 0 || shared > 0)
    .sort(
      (a, b) =>
        b.shared - a.shared ||
        a.person.openTasks - b.person.openTasks ||
        a.person.fullName.localeCompare(b.person.fullName),
    )
    .slice(0, limit)
    .map(({ person }) => person);
}
