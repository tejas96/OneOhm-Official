import { otherYear, todayIn } from '@oneohm/shared';
import { dateLocale } from '@/i18n/language';

export const BUSINESS_TIME_ZONE = 'Asia/Kolkata';

/** "Tue, 4 Nov" ("Tue, 5 May 2020" in another year) for a calendar date (YYYY-MM-DD), in the app's language. */
export function shortDate(date: string): string {
  return new Intl.DateTimeFormat(dateLocale(), {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...otherYear(date),
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));
}

/** "4 November 2026" for a calendar date. */
export function longDate(date: string): string {
  return new Intl.DateTimeFormat(dateLocale(), {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));
}

/** "4 Nov 2026" for a moment in time, in India. */
export function momentDate(instant: string): string {
  return new Intl.DateTimeFormat(dateLocale(), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: BUSINESS_TIME_ZONE,
  }).format(new Date(instant));
}

/** "Saturday, 1 November" for the top of Home. */
export function longToday(now = new Date()): string {
  return new Intl.DateTimeFormat(dateLocale(), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: BUSINESS_TIME_ZONE,
  }).format(now);
}

/** "4 Nov, 4:30 pm" for a moment in time, in India. */
export function shortMoment(instant: string): string {
  return new Intl.DateTimeFormat(dateLocale(), {
    day: 'numeric',
    month: 'short',
    ...otherYear(todayIn(BUSINESS_TIME_ZONE, new Date(instant))),
    hour: 'numeric',
    minute: '2-digit',
    timeZone: BUSINESS_TIME_ZONE,
  }).format(new Date(instant));
}
