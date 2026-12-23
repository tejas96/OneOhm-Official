import { type Database, projects, type projectTasks } from '@oneohm/database';
import { factApplies, factLabel, factProblems, measurementsFor } from '@oneohm/domain';
import { eq } from 'drizzle-orm';
import { invalid } from '../../common/http/errors';
import { projectFactChoices } from '../../common/read-models/structure-choices';
import { disagreements, knownFactKeys } from './project-facts';
import { serialProblems } from './serial-check';
import { purchaseOrderProblem } from './store-task-link';
import { missingCaptures } from './task-completion';

/**
 * Every fact the task records is there and in the right form, or it is refused with the
 * reason under each box. Returns the keys the project already knew.
 */
export async function checkCompletion(
  db: Database,
  task: typeof projectTasks.$inferSelect,
  facts: Readonly<Record<string, string>>,
): Promise<Set<string>> {
  const knownKeys = await knownFactKeys(db, task.projectId);
  const [site] = await db
    .select({ projectType: projects.type, groundMount: projects.groundMount })
    .from(projects)
    .where(eq(projects.id, task.projectId))
    .limit(1);
  // A fact the site cannot have is never required (QA F49); measurements are facts too.
  const asked = site ? task.captures.filter((key) => factApplies(key, site)) : task.captures;
  const fields = [...new Set([...asked, ...measurementsFor(task)])];
  const missing = missingCaptures(fields, facts, knownKeys);
  // A number box holding words or a date in another form would print wrong on the reports.
  const misfits = {
    ...(await disagreements(db, task.projectId, facts)),
    ...factProblems(facts, await projectFactChoices(db, task.projectId)),
    ...(await serialProblems(db, task.projectId, facts, fields)),
    ...(fields.includes('purchase_order_number')
      ? await purchaseOrderProblem(db, task.projectId, facts)
      : {}),
  };
  if (missing.length > 0 || Object.keys(misfits).length > 0) {
    throw invalid(
      missing.length > 0
        ? 'Add the details this task records before completing it.'
        : 'Some details are not in the right form.',
      {
        ...Object.fromEntries(missing.map((key) => [key, `${factLabel(key)} is required.`])),
        ...misfits,
      },
    );
  }
  return knownKeys;
}
