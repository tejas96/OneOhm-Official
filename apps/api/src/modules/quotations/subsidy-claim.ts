import {
  type DatabaseExecutor,
  projectActivities,
  projects,
  type projectTasks,
  properties,
  quotations,
} from '@oneohm/database';
import { and, eq, gt, ne, sql } from 'drizzle-orm';
import { recordAudit } from '../../common/audit';
import type { Actor } from '../../common/auth/actor';
import { notFound } from '../../common/http/errors';

/** The task whose completion means the government has paid the subsidy. */
export const SUBSIDY_RELEASE_TASK = 'subsidy_release';

/**
 * One subsidy per property (PRD 3.5): once it is released, the property is marked, so
 * any later quotation for it shows the reason instead of a subsidy. Runs inside the
 * task's completion transaction.
 */
export async function recordSubsidyClaim(
  tx: DatabaseExecutor,
  task: Pick<typeof projectTasks.$inferSelect, 'templateKey' | 'projectId'>,
  userId: string,
): Promise<void> {
  if (task.templateKey !== SUBSIDY_RELEASE_TASK) return;
  const [project] = await tx
    .select({ propertyId: projects.propertyId })
    .from(projects)
    .where(eq(projects.id, task.projectId))
    .limit(1);
  if (!project) return;
  await tx
    .update(properties)
    .set({ subsidyClaimed: true, updatedAt: new Date() })
    .where(eq(properties.id, project.propertyId));
  await tx.insert(projectActivities).values({
    projectId: task.projectId,
    kind: 'subsidy',
    message: 'Subsidy released. The site is marked as having used its one subsidy.',
    userId,
  });
}

/**
 * The live project that already gets this site's one subsidy, or null (QA A-36): its money
 * comes months before the release task marks the site. The quotation being made does not
 * count its own project: `number` when it has one, else the open quotation it replaces, or
 * the project whose turned-down survey revision it redrafts.
 */
export async function subsidyTakenBy(
  db: DatabaseExecutor,
  propertyId: string,
  number?: string,
): Promise<{ id: string; code: string } | null> {
  const own = number
    ? ne(quotations.number, number)
    : sql`${projects.budgetStatus} <> 'revision_needed' and not exists (
        select 1 from quotations oq
         where oq.property_id = ${propertyId} and oq.number = ${quotations.number}
           and oq.status in ('draft', 'sent'))`;
  const [row] = await db
    .select({ id: projects.id, code: projects.code })
    .from(projects)
    .innerJoin(quotations, eq(quotations.id, projects.quotationId))
    .where(
      and(
        eq(projects.propertyId, propertyId),
        ne(projects.status, 'cancelled'),
        gt(quotations.subsidyPaise, 0),
        own,
      ),
    )
    .limit(1);
  return row ?? null;
}

/** Staff set it when a subsidy was claimed elsewhere, or clear a mistake (audited). */
export async function setSubsidyClaimed(
  db: DatabaseExecutor,
  actor: Actor,
  propertyId: string,
  claimed: boolean,
): Promise<{ subsidyClaimed: boolean }> {
  const [row] = await db
    .update(properties)
    .set({ subsidyClaimed: claimed, updatedAt: new Date() })
    .where(eq(properties.id, propertyId))
    .returning({ subsidyClaimed: properties.subsidyClaimed });
  if (!row) throw notFound('That property');
  await recordAudit(db, actor.userId, 'property.subsidy_claimed', 'property', propertyId, {
    claimed,
  });
  return row;
}
