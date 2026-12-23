import { otherYear, todayIn } from '@oneohm/shared';
import { BUSINESS_TIME_ZONE } from '@/lib/dates';

/** "12 Oct" in India time for an instant; "12 Oct 2025" in another year. */
export const dayOf = (instant: string) =>
  new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    ...otherYear(todayIn(BUSINESS_TIME_ZONE, new Date(instant))),
    timeZone: BUSINESS_TIME_ZONE,
  }).format(new Date(instant));
