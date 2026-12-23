import type { DispatchData } from '@oneohm/api-contracts';
import {
  type DatabaseExecutor,
  paymentMilestones,
  payments,
  projects,
  projectTasks,
} from '@oneohm/database';
import { dayText, formatInr, todayIn } from '@oneohm/shared';
import { and, asc, eq, isNotNull, ne, or, sql } from 'drizzle-orm';
import { assertNotFuture } from '../../common/dates';
import { conflict, invalid } from '../../common/http/errors';
import { assertNotCancelled } from '../projects/project-open';

/**
 * What should be settled before goods leave the store: the customer's payments that are due
 * or fall due with the dispatch, and the design still waiting for approval. A warning, not a
 * wall: the sender can say they know and send anyway.
 */
export async function dispatchWarnings(db: DatabaseExecutor, projectId: string): Promise<string[]> {
  const milestones = await db
    .select({
      label: paymentMilestones.label,
      // Tables spelled out: drizzle leaves a lone table's columns bare, which a subquery misreads.
      left: sql<string>`${paymentMilestones}.amount_paise - coalesce((select sum(p.amount_paise) from ${payments} p where p.milestone_id = ${paymentMilestones}.id), 0)`,
    })
    .from(paymentMilestones)
    .where(
      and(
        eq(paymentMilestones.projectId, projectId),
        eq(paymentMilestones.payer, 'customer'),
        ne(paymentMilestones.status, 'paid'),
        or(isNotNull(paymentMilestones.dueAt), eq(paymentMilestones.trigger, 'material_dispatch')),
      ),
    )
    .orderBy(asc(paymentMilestones.position));
  const design = await db
    .select({ title: projectTasks.title })
    .from(projectTasks)
    .where(
      and(
        eq(projectTasks.projectId, projectId),
        eq(projectTasks.templateKey, 'system_design'),
        ne(projectTasks.status, 'completed'),
      ),
    );
  return [
    ...milestones
      .filter((row) => Number(row.left) > 0)
      .map((row) => `${formatInr(Number(row.left))} for "${row.label}" is not paid yet.`),
    ...design.map((row) => `"${row.title}" is not finished yet.`),
  ];
}

/** Refuses a wrong date, a cancelled project, and warnings nobody has read. */
export async function checkDispatch(
  db: DatabaseExecutor,
  projectId: string,
  input: Pick<DispatchData, 'dispatchedOn' | 'acknowledged'>,
): Promise<string[]> {
  await assertNotCancelled(db, projectId);
  assertNotFuture(input.dispatchedOn, 'dispatchedOn');
  const [project] = await db
    .select({
      code: projects.code,
      startDate: projects.startDate,
      createdAt: projects.createdAt,
    })
    .from(projects)
    .where(eq(projects.id, projectId));
  // A project may start next week and its goods leave today; before it existed they cannot.
  const from = project && [project.startDate, todayIn(undefined, project.createdAt)].sort()[0];
  if (from && input.dispatchedOn < from) {
    throw invalid(`Goods cannot leave before ${project.code} started.`, {
      dispatchedOn: `The project started on ${dayText(from)}.`,
    });
  }
  const warnings = await dispatchWarnings(db, projectId);
  if (warnings.length > 0 && !input.acknowledged)
    throw conflict(`Check this first: ${warnings.join(' ')}`, 'dispatch_warnings', { warnings });
  return warnings;
}
