import { customerGroups, type DatabaseExecutor } from '@oneohm/database';
import { and, eq, ne, sql } from 'drizzle-orm';
import { type AppError, invalid } from '../../common/http/errors';

/** The database index that keeps group names unique whatever the case. */
export const GROUP_NAME_INDEX = 'customer_groups_name_unique';

/** One space between words: "  Gharkul   Phase 2 " is "Gharkul Phase 2". */
export const tidyGroupName = (name: string): string => name.trim().replace(/\s+/g, ' ');

/** The words a person sees when the name is already taken. */
export function nameTaken(existing: { name: string; active: boolean }): AppError {
  const message = existing.active
    ? `A group named "${existing.name}" already exists.`
    : `A group named "${existing.name}" is archived. Bring it back in Settings → Customer groups.`;
  return invalid(message, { name: 'Pick another name, or use that group.' });
}

/** Two saves at once got past the check; the database index refused the second. */
export function groupNameClash(error: unknown): AppError | null {
  const seen = (value: unknown) =>
    typeof value === 'object' && value !== null
      ? (value as { code?: string; constraint_name?: string; constraint?: string })
      : undefined;
  for (const candidate of [seen(error), seen((error as { cause?: unknown })?.cause)]) {
    const constraint = candidate?.constraint_name ?? candidate?.constraint;
    if (candidate?.code === '23505' && constraint === GROUP_NAME_INDEX) {
      return invalid('A group with this name already exists.', { name: 'Pick another name.' });
    }
  }
  return null;
}

/** The group already named this, in any case, other than `exceptId`. */
export async function groupNamed(
  db: DatabaseExecutor,
  name: string,
  exceptId?: string,
): Promise<typeof customerGroups.$inferSelect | undefined> {
  const [row] = await db
    .select()
    .from(customerGroups)
    .where(
      and(
        sql`lower(${customerGroups.name}) = ${name.toLowerCase()}`,
        exceptId ? ne(customerGroups.id, exceptId) : undefined,
      ),
    )
    .limit(1);
  return row;
}

/**
 * A group a customer may be newly put in: it exists and is not archived. A customer who
 * already sits in an archived group keeps it; the caller only checks a change.
 */
export async function assertGroupChoosable(
  db: DatabaseExecutor,
  groupId: string,
  field = 'groupId',
): Promise<void> {
  const [row] = await db
    .select({ active: customerGroups.active })
    .from(customerGroups)
    .where(eq(customerGroups.id, groupId))
    .limit(1);
  if (!row) throw invalid('That group was not found.', { [field]: 'Pick the group again.' });
  if (!row.active) {
    throw invalid('That group is archived. Pick another one.', { [field]: 'Archived group.' });
  }
}
