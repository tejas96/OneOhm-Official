import type { SiteOfficeRef } from '@oneohm/api-contracts';
import { type DatabaseExecutor, discomOffices, properties } from '@oneohm/database';
import { officeProblem } from '@oneohm/domain';
import { inArray, sql } from 'drizzle-orm';
import { invalid } from '../http/errors';

type OfficeRow = typeof discomOffices.$inferSelect;

/** A site's office without its in-charge people (those stay on the DISCOM desk). */
export const officeRef = (row: OfficeRow): SiteOfficeRef => ({
  id: row.id,
  circle: row.circle,
  division: row.division,
  subdivision: row.subdivision,
  active: row.active,
});

/** Offices by id, for the sites that name them. */
export async function officesById(
  db: DatabaseExecutor,
  ids: readonly (string | null | undefined)[],
): Promise<Map<string, OfficeRow>> {
  const wanted = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  if (wanted.length === 0) return new Map();
  const rows = await db.select().from(discomOffices).where(inArray(discomOffices.id, wanted));
  return new Map(rows.map((row) => [row.id, row]));
}

/** The office a site names, or null. */
export async function officeOf(
  db: DatabaseExecutor,
  id: string | null | undefined,
): Promise<OfficeRow | null> {
  if (!id) return null;
  return (await officesById(db, [id])).get(id) ?? null;
}

/**
 * The office a site will have after a change: one of its DISCOM's offices, checked; null
 * when the DISCOM changes and no office is sent (the old one belonged to the old DISCOM).
 * Undefined leaves the office as it is.
 */
export async function nextSiteOffice(
  db: DatabaseExecutor,
  current: { readonly discomId: string | null; readonly discomOfficeId: string | null } | null,
  patch: {
    readonly discomId?: string | null | undefined;
    readonly discomOfficeId?: string | null | undefined;
  },
  field = 'discomOfficeId',
): Promise<string | null | undefined> {
  const discomId = patch.discomId === undefined ? (current?.discomId ?? null) : patch.discomId;
  const discomChanged = patch.discomId !== undefined && patch.discomId !== current?.discomId;
  const wanted =
    patch.discomOfficeId === undefined ? (discomChanged ? null : undefined) : patch.discomOfficeId;
  if (!wanted) return wanted;
  const problem = officeProblem(await officeOf(db, wanted), {
    discomId,
    currentOfficeId: current?.discomOfficeId ?? null,
  });
  if (problem) throw invalid(problem, { [field]: problem });
  return wanted;
}

/**
 * For updates that set a site's DISCOM without its office (field app, lead and task
 * steps): the office stays only when the DISCOM is the same one.
 */
export const officeAfterDiscom = (discomId: string | null) =>
  sql`case when ${properties.discomId} is not distinct from ${discomId}::uuid then ${properties.discomOfficeId} else null end`;
