import { type SQL, sql } from 'drizzle-orm';
import { projectTasks } from './schema/projects.schema';

/**
 * Leaves out the work of cancelled projects (QA A-40): the tasks keep the state they were
 * in, for the record, but they are nobody's work any more. For lists of people's tasks that
 * do not already look at the project's status.
 */
export const onWantedProject: SQL = sql`not exists (
  select 1 from projects gone where gone.id = ${projectTasks.projectId} and gone.status = 'cancelled')`;
