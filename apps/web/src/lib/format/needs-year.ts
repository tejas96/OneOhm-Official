/** The year of a moment in a time zone, for comparing with this year. */
const yearIn = (date: Date, timeZone: string) =>
  new Intl.DateTimeFormat('en-US', { year: 'numeric', timeZone }).format(date);

/** The options this looks at. */
interface DateOptions {
  readonly day?: string | undefined;
  readonly month?: string | undefined;
  readonly year?: string | undefined;
  readonly timeZone?: string | undefined;
}

/**
 * "5 May" is this year's 5 May. A day of any other year must say its year, so a date typed
 * with a wrong year is seen in every list (QA A-76). Options that already say what to do
 * about the year, or show no day, are left alone.
 */
export function needsYear(
  options: DateOptions | undefined,
  dates: readonly (Date | number)[],
  now: Date,
  timeZone: string,
): boolean {
  if (!options?.day || !options.month || options.year) return false;
  const zone = options.timeZone ?? timeZone;
  const thisYear = yearIn(now, zone);
  return dates.some((date) => {
    const day = new Date(date);
    return !Number.isNaN(day.getTime()) && yearIn(day, zone) !== thisYear;
  });
}
