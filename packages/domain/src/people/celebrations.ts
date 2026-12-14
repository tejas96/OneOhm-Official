import { addDays, daysBetween } from '@oneohm/shared';

/** How far ahead the Today card looks for birthdays and work anniversaries. */
export const CELEBRATION_DAYS = 7;

export interface CelebrationPerson {
  readonly userId: string;
  readonly dateOfBirth: string | null;
  readonly joinedOn: string | null;
}

export interface Celebration {
  readonly userId: string;
  readonly kind: 'birthday' | 'work_anniversary';
  /** This year's day, `YYYY-MM-DD`. */
  readonly date: string;
  /** 0 for today. */
  readonly daysAway: number;
  /** Years with the company on that day; null for birthdays (age is private). */
  readonly years: number | null;
}

const isLeapYear = (year: number) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

/** The next time a `YYYY-MM-DD` day comes round, on or after `today`; 29 Feb is 28 Feb in other years. */
export function nextOccurrence(date: string, today: string): string {
  const monthDay = date.slice(5);
  const on = (year: number) =>
    monthDay === '02-29' && !isLeapYear(year) ? `${year}-02-28` : `${year}-${monthDay}`;
  const year = Number(today.slice(0, 4));
  const thisYear = on(year);
  return thisYear >= today ? thisYear : on(year + 1);
}

/**
 * Birthdays and work anniversaries from `today` up to `days` ahead, soonest first. A
 * joining day counts from the first full year; a future joining day never counts.
 */
export function upcomingCelebrations(
  people: readonly CelebrationPerson[],
  today: string,
  days = CELEBRATION_DAYS,
): Celebration[] {
  const last = addDays(today, days);
  const out: Celebration[] = [];
  for (const person of people) {
    if (person.dateOfBirth) {
      const date = nextOccurrence(person.dateOfBirth, today);
      if (date <= last)
        out.push({
          userId: person.userId,
          kind: 'birthday',
          date,
          daysAway: daysBetween(today, date),
          years: null,
        });
    }
    if (person.joinedOn && person.joinedOn < today) {
      const date = nextOccurrence(person.joinedOn, today);
      const years = Number(date.slice(0, 4)) - Number(person.joinedOn.slice(0, 4));
      if (date <= last && years >= 1)
        out.push({
          userId: person.userId,
          kind: 'work_anniversary',
          date,
          daysAway: daysBetween(today, date),
          years,
        });
    }
  }
  return out.sort((a, b) => a.daysAway - b.daysAway || a.kind.localeCompare(b.kind));
}
