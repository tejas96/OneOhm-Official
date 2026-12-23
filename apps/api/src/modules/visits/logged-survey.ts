import { type Database, visits } from '@oneohm/database';
import { todayIn } from '@oneohm/shared';
import { and, eq, isNull, lte } from 'drizzle-orm';
import { currentCalendar } from '../../common/calendar';
import { finishVisit } from './visit-finish';
import { scopeOfRow, targetOf } from './visit-reads';

/**
 * Staff logged a visit on a lead: the survey booked for that day is the visit that happened, so it
 * is done. Left open it would be marked missed in the evening, and the lead moved back to
 * Contacted, although somebody went. A survey of a later day, or a pick not confirmed, stays.
 */
export async function finishLoggedSurvey(
  db: Database,
  leadId: string,
  userId: string,
): Promise<void> {
  await db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(visits)
      .where(
        and(
          eq(visits.leadId, leadId),
          eq(visits.kind, 'survey'),
          eq(visits.status, 'confirmed'),
          isNull(visits.taskId),
          isNull(visits.serviceRequestId),
          lte(visits.day, todayIn(currentCalendar().timeZone)),
        ),
      )
      .limit(1)
      .for('update');
    if (!row) return;
    const { title } = await targetOf(tx, scopeOfRow(row));
    await finishVisit(tx, row, userId, title, { keepPlan: true });
  });
}
