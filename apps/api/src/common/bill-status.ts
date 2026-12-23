import type { payables } from '@oneohm/database';

/** The states of a bill that still stands. */
export type BillStatus = Exclude<(typeof payables.$inferSelect)['status'], 'cancelled'>;

/**
 * Narrows a status read by a query that leaves cancelled bills out (or by one for staff
 * bonuses, which are never cancelled), so the value is always one of the three.
 */
export const billStatus = (status: (typeof payables.$inferSelect)['status']): BillStatus =>
  status as BillStatus;
