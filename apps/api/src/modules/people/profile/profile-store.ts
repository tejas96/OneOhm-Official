import type { PersonProfileInput } from '@oneohm/api-contracts';
import { type DatabaseExecutor, personProfiles, userRoles } from '@oneohm/database';
import { PROFILE_PROBLEM_TEXT, profileProblems } from '@oneohm/domain';
import { todayIn } from '@oneohm/shared';
import { and, eq, inArray, ne, sql } from 'drizzle-orm';
import { currentCalendar } from '../../../common/calendar';
import { conflict, invalid } from '../../../common/http/errors';
import { kindsOfRoles } from '../person-invite';
import { type ProfileRow, profileColumns, setsFirm } from './profile-view';

/** Each person's profile row, by user id (missing until the first save). */
export async function profilesOf(
  db: DatabaseExecutor,
  ids: readonly string[],
): Promise<Map<string, ProfileRow>> {
  if (ids.length === 0) return new Map();
  const rows = await db
    .select()
    .from(personProfiles)
    .where(inArray(personProfiles.userId, [...ids]));
  return new Map(rows.map((row) => [row.userId, row]));
}

export interface ProfileContext {
  /** The person after the edit: their main mobile and whether they hold a reseller role. */
  readonly mainPhone: string | null;
  readonly isReseller: boolean;
}

/** An edit of one of the two dates is checked against the other one already saved. */
async function bothDates(
  db: DatabaseExecutor,
  userId: string | null,
  input: PersonProfileInput,
): Promise<PersonProfileInput> {
  if (!userId || (input.joinedOn === undefined) === (input.dateOfBirth === undefined)) return input;
  const saved = (await profilesOf(db, [userId])).get(userId);
  return {
    ...input,
    joinedOn: input.joinedOn === undefined ? saved?.joinedOn : input.joinedOn,
    dateOfBirth: input.dateOfBirth === undefined ? saved?.dateOfBirth : input.dateOfBirth,
  };
}

/**
 * Refuses a profile edit that breaks a rule: age 16 to 80, joining day not ahead, experience
 * 0 to 60, a 6-digit pincode, an alternate phone other than the main one, a firm only for a
 * reseller, and a firm code no other reseller uses.
 */
export async function assertProfile(
  db: DatabaseExecutor,
  userId: string | null,
  input: PersonProfileInput,
  context: ProfileContext,
): Promise<void> {
  const problems = profileProblems(
    { ...(await bothDates(db, userId, input)), mainPhone: context.mainPhone },
    todayIn(currentCalendar().timeZone),
  );
  const fields = Object.fromEntries(
    Object.entries(problems).map(([field, problem]) => [
      `profile.${field}`,
      PROFILE_PROBLEM_TEXT[problem],
    ]),
  );
  if (Object.keys(fields).length > 0)
    throw invalid(Object.values(fields)[0] ?? 'Check the details.', fields);
  if (setsFirm(input.firm) && !context.isReseller)
    throw invalid('Only a reseller has a firm. Give the Reseller role first.', {
      'profile.firm': 'Only for resellers.',
    });
  const code = input.firm?.code;
  if (code) {
    const [taken] = await db
      .select({ userId: personProfiles.userId })
      .from(personProfiles)
      .where(
        and(
          eq(personProfiles.firmCode, code),
          ...(userId ? [ne(personProfiles.userId, userId)] : []),
        ),
      )
      .limit(1);
    if (taken)
      throw conflict('Another reseller already uses this company code.', 'firm_code_taken');
  }
}

/** Saves the given keys (the row is made on the first save); returns the names changed. */
export async function saveProfile(
  db: DatabaseExecutor,
  userId: string,
  input: PersonProfileInput,
): Promise<string[]> {
  const columns = profileColumns(input);
  const changed = Object.keys(columns);
  if (changed.length === 0) return [];
  await db
    .insert(personProfiles)
    .values({ userId, ...columns })
    .onConflictDoUpdate({
      target: personProfiles.userId,
      set: { ...columns, version: sql`${personProfiles.version} + 1`, updatedAt: new Date() },
    });
  return changed;
}

/**
 * Checks a profile edit made with a create or update: the roles after the change decide
 * whether a firm is allowed (`roleIds` when they change, else the roles held now).
 */
export async function checkProfileEdit(
  db: DatabaseExecutor,
  userId: string | null,
  input: PersonProfileInput | undefined,
  after: { readonly roleIds?: readonly string[] | undefined; readonly mainPhone: string | null },
): Promise<void> {
  if (!input) return;
  const roleIds =
    after.roleIds ??
    (userId
      ? (
          await db
            .select({ roleId: userRoles.roleId })
            .from(userRoles)
            .where(eq(userRoles.userId, userId))
        ).map((row) => row.roleId)
      : []);
  const kinds = await kindsOfRoles(db, roleIds);
  await assertProfile(db, userId, input, {
    mainPhone: after.mainPhone,
    isReseller: kinds.includes('reseller'),
  });
}
