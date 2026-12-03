import {
  projectFacts,
  projects,
  type projectTasks,
  properties,
  type Transaction,
} from '@oneohm/database';
import { and, eq, sql } from 'drizzle-orm';
import { recordAudit } from '../../common/audit';

/**
 * QA F5: what the survey measured is what the site is. Finishing a task that records the
 * number of floors puts it on the customer's site, so the next quote for that site starts
 * from the surveyed floors, not from the number typed at quote time. Audited with the old value.
 */
export async function syncSiteFromTask(
  tx: Transaction,
  task: typeof projectTasks.$inferSelect,
  userId: string,
): Promise<void> {
  if (!task.captures.includes('site_floors')) return;
  const [row] = await tx
    .select({ value: projectFacts.value, propertyId: projects.propertyId })
    .from(projectFacts)
    .innerJoin(projects, eq(projects.id, projectFacts.projectId))
    .where(and(eq(projectFacts.projectId, task.projectId), eq(projectFacts.key, 'site_floors')))
    .limit(1);
  const floors = Number(row?.value.trim());
  if (!row || !Number.isInteger(floors) || floors < 0) return;
  const [site] = await tx
    .select({ floors: properties.floors })
    .from(properties)
    .where(eq(properties.id, row.propertyId))
    .limit(1);
  if (!site || site.floors === floors) return;
  await tx
    .update(properties)
    .set({ floors, version: sql`${properties.version} + 1`, updatedAt: new Date() })
    .where(eq(properties.id, row.propertyId));
  await recordAudit(tx, userId, 'property.floors_surveyed', 'property', row.propertyId, {
    from: site.floors,
    to: floors,
    taskId: task.id,
  });
}
