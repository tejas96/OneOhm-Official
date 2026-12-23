'use client';

import { useFormatter as useIntlFormatter, useTimeZone } from 'next-intl';
import { useMemo } from 'react';
import { needsYear } from './needs-year';

type Formatter = ReturnType<typeof useIntlFormatter>;
type Options = Parameters<Formatter['dateTime']>[2];

/**
 * next-intl's formatter with one rule of ours on top: a date without a year is this year's,
 * so any other year is written out. Use this one, never `useFormatter` from next-intl.
 */
export function useFormatter(): Formatter {
  const format = useIntlFormatter();
  const timeZone = useTimeZone() ?? 'Asia/Kolkata';
  return useMemo(() => {
    const withYear = (options: Options, ...dates: (Date | number)[]): Options =>
      needsYear(options, dates, new Date(), timeZone) ? { ...options, year: 'numeric' } : options;
    const dateTime = (value: Date | number, options?: Options) =>
      format.dateTime(value, withYear(options, value));
    const dateTimeRange = (start: Date | number, end: Date | number, options?: Options) =>
      format.dateTimeRange(start, end, withYear(options, start, end));
    return { ...format, dateTime, dateTimeRange } as Formatter;
  }, [format, timeZone]);
}
