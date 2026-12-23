import type { DatabaseExecutor } from '@oneohm/database';
import { slotHalf } from '@oneohm/domain';
import { tellBooked } from './visit-booked';
import { openVisitFor, targetOf } from './visit-reads';
import { cancelVisit, saveVisit } from './visit-store';
import { timesFor } from './visit-times';

/**
 * The service desk's visit day goes through the visit record (redesign §8): the day books the
 * first free slot of the person who comes (the desk picks days, not times), the customer is
 * told with [Okay] [Change day], and clearing the day cancels the visit quietly. Answers
 * whether the customer hears of it, or null when nothing was booked.
 */
export async function setServiceDay(
  tx: DatabaseExecutor,
  userId: string,
  serviceRequestId: string,
  visitOn: string | null,
  timeZone: string,
): Promise<boolean | null> {
  const target = await targetOf(tx, { serviceRequestId });
  const existing = await openVisitFor(tx, target);
  if (!visitOn) {
    if (existing) await cancelVisit(tx, existing, userId, 'The day was cleared', target.title);
    return null;
  }
  if (existing && existing.day === visitOn && existing.status === 'confirmed') return null;
  const [first] = await timesFor(tx, visitOn, {
    crew: target.crew,
    who: 'staff',
    timeZone,
    ...(existing ? { exceptVisitId: existing.id } : {}),
  });
  const slot =
    existing?.day === visitOn ? existing.slot : first ? slotHalf(first.startMin) : 'morning';
  const { row, moved } = await saveVisit(
    tx,
    target,
    { day: visitOn, slot, status: 'confirmed', by: 'staff', userId },
    existing,
    new Date(),
    timeZone,
  );
  return tellBooked(tx, target, row, moved, userId);
}
