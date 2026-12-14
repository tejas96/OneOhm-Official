import type { Celebrations } from '@oneohm/api-contracts';
import { type DatabaseExecutor, personProfiles, users } from '@oneohm/database';
import { upcomingCelebrations } from '@oneohm/domain';
import { todayIn } from '@oneohm/shared';
import { and, eq, isNull } from 'drizzle-orm';
import { currentCalendar } from '../../../common/calendar';
import { userRefOf } from '../../../common/photo-url';

/**
 * Birthdays and work anniversaries of active people, today and the next 7 days on the
 * business calendar, for the Today card. Only the day is shown, never the birth year.
 */
export async function readCelebrations(db: DatabaseExecutor): Promise<Celebrations> {
  const today = todayIn(currentCalendar().timeZone);
  const rows = await db
    .select({
      id: users.id,
      fullName: users.fullName,
      avatar: users.avatarDocumentId,
      dateOfBirth: personProfiles.dateOfBirth,
      joinedOn: personProfiles.joinedOn,
    })
    .from(personProfiles)
    .innerJoin(users, eq(users.id, personProfiles.userId))
    .where(and(eq(users.status, 'active'), isNull(users.leftOn)));
  const byId = new Map(rows.map((row) => [row.id, row]));
  const items = upcomingCelebrations(
    rows.map((row) => ({ userId: row.id, dateOfBirth: row.dateOfBirth, joinedOn: row.joinedOn })),
    today,
  ).flatMap(({ userId, ...rest }) => {
    const person = byId.get(userId);
    return person ? [{ user: userRefOf(person.id, person.fullName, person.avatar), ...rest }] : [];
  });
  return { today, items };
}
