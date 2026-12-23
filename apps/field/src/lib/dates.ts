import { addDays, daysBetween, otherYear, todayIn } from '@oneohm/shared';

export const BUSINESS_TIME_ZONE = 'Asia/Kolkata';

/** Today's calendar date (YYYY-MM-DD) where OneOhm works. */
export function businessToday(): string {
  return todayIn(BUSINESS_TIME_ZONE);
}

/** "Tue, 4 Nov" ("Tue, 5 May 2020" in another year) for a calendar date. */
export function shortDate(date: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...otherYear(date),
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));
}

/** "Today", "Tomorrow", "Yesterday" or the short date. */
export function relativeDate(date: string, today = businessToday()): string {
  const diff = daysBetween(today, date);
  if (diff === 0) return 'today';
  if (diff === 1) return 'tomorrow';
  if (diff === -1) return 'yesterday';
  return shortDate(date);
}

/** "Saturday, 1 November" for the header of the day. */
export function longToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: BUSINESS_TIME_ZONE,
  }).format(now);
}

/** "12 Oct, 4:30 pm" for a moment in time. */
export function shortMoment(instant: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    ...otherYear(todayIn(BUSINESS_TIME_ZONE, new Date(instant))),
    hour: 'numeric',
    minute: '2-digit',
    timeZone: BUSINESS_TIME_ZONE,
  }).format(new Date(instant));
}

export { addDays, daysBetween };

/** "9:42 am" in India time for an instant. */
export function clockTime(instant: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: BUSINESS_TIME_ZONE,
  }).format(new Date(instant));
}

/** The time of day in India as "HH:MM" (24-hour), for comparing with follow-up slots. */
export function businessClock(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: BUSINESS_TIME_ZONE,
  }).formatToParts(now);
  const hour = parts.find((part) => part.type === 'hour')?.value ?? '00';
  const minute = parts.find((part) => part.type === 'minute')?.value ?? '00';
  return `${hour}:${minute}`;
}

/** "10:42" in India time (24-hour) for an instant, as the site notices show it. */
export function clock24(instant: string): string {
  return businessClock(new Date(instant));
}
