import { addDays, dayText, todayIn } from '@oneohm/shared';
import { invalid } from './http/errors';

/** Money older than this is nearly always a typing mistake (2019 for 2026). */
const OLDEST_MONEY_DAYS = 730;
/** A bill's due date sits near today: further away than this is a wrong year. */
const FURTHEST_DUE_DAYS = 730;

/** Money dates (paid, received, cleared, deposited): today or earlier, at most 2 years back. */
export function assertMoneyDate(day: string | null | undefined, field: string): void {
  if (!day) return;
  assertNotFuture(day, field);
  assertNotOlder(day, field);
}

/** Something that already happened (goods arrived, goods sent) cannot be after today. */
export function assertNotFuture(day: string | null | undefined, field: string): void {
  if (day && day > todayIn()) {
    throw invalid('This date cannot be in the future.', { [field]: 'Pick today or earlier.' });
  }
}

/** Work still to be done cannot be due on a day that is already gone. */
export function assertNotPast(day: string | null | undefined, field: string): void {
  if (day && day < todayIn()) {
    throw invalid('This date is already over.', { [field]: 'Pick today or later.' });
  }
}

/** A due date within 2 years of today, on either side. */
export function assertNearDueDate(day: string, field: string): void {
  assertNotOlder(day, field);
  const furthest = addDays(todayIn(), FURTHEST_DUE_DAYS);
  if (day > furthest) {
    throw invalid('This date is too far away. Check the year.', {
      [field]: `Pick ${dayText(furthest)} or earlier.`,
    });
  }
}

function assertNotOlder(day: string, field: string): void {
  const oldest = addDays(todayIn(), -OLDEST_MONEY_DAYS);
  if (day < oldest) {
    throw invalid('This date is more than 2 years old. Check the year.', {
      [field]: `Pick ${dayText(oldest)} or later.`,
    });
  }
}
