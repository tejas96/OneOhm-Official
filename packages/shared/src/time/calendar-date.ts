/**
 * Calendar dates (`YYYY-MM-DD`) for schedules, kept as strings so no timezone ever
 * shifts a due date. Instants (timestamps) are stored separately as UTC.
 */
const DAY_MS = 86_400_000;

export function addDays(date: string, days: number): string {
  const time = Date.parse(`${date}T00:00:00Z`);
  if (Number.isNaN(time)) throw new Error(`Not a calendar date: ${date}`);
  return new Date(time + days * DAY_MS).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

/** Today in the business timezone (India), as a calendar date. */
export function todayIn(timeZone = 'Asia/Kolkata', now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

const DAY_TEXT = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

/** A calendar date in words for a message, always with its year: "20 Dec 2026". */
export function dayText(date: string): string {
  return DAY_TEXT.format(new Date(`${date}T00:00:00Z`));
}

/**
 * The year part of a short date: shown only for a day of another year, so "5 May" is always
 * this year's and a wrong year is seen (QA A-76). Spread it into Intl.DateTimeFormat options.
 */
export function otherYear(date: string, today: string = todayIn()): { year?: 'numeric' } {
  return date.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' };
}
