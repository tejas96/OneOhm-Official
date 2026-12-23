import { type DatabaseExecutor, documents, projectTasks } from '@oneohm/database';
import { PRIVATE_DOCUMENT_CATEGORIES, PRIVATE_REPORT_KEYS } from '@oneohm/domain';
import { and, eq, isNull, notInArray, or, type SQL, sql } from 'drizzle-orm';
import type { Actor } from '../../common/auth/actor';
import { type DocumentLinks, privateReachOf } from './document-access';

type DocumentRow = typeof documents.$inferSelect;

const HANDED_IN: readonly string[] = ['completed', 'in_review'];

/** What decides who may see or change this file, with its task read from the database. */
export async function linksOf(db: DatabaseExecutor, row: DocumentRow): Promise<DocumentLinks> {
  const [task] = row.taskId
    ? await db
        .select({ assignee: projectTasks.assigneeUserId, status: projectTasks.status })
        .from(projectTasks)
        .where(eq(projectTasks.id, row.taskId))
        .limit(1)
    : [];
  return {
    uploadedByUserId: row.uploadedByUserId,
    category: row.category,
    reportKey: row.reportKey,
    projectId: row.projectId,
    madeBySystem: row.source === 'system',
    taskAssigneeId: task?.assignee ?? null,
    taskHandedIn: HANDED_IN.includes(task?.status ?? ''),
  };
}

/** Files on a task given to this person, or that they added. */
export const ownPapers = (userId: string): SQL =>
  or(
    eq(documents.uploadedByUserId, userId),
    sql`exists (select 1 from ${projectTasks} where ${projectTasks.id} = ${documents.taskId} and ${projectTasks.assigneeUserId} = ${userId})`,
  ) as SQL;

/**
 * The list's side of `canViewDocument`: leaves out the ID and bank papers this person's
 * work does not need. Undefined when nothing has to be left out.
 */
export function visiblePapers(actor: Pick<Actor, 'userId' | 'capabilities'>): SQL | undefined {
  const reach = privateReachOf(actor);
  if (reach === 'all') return undefined;
  const open = and(
    notInArray(documents.category, [...PRIVATE_DOCUMENT_CATEGORIES]),
    or(isNull(documents.reportKey), notInArray(documents.reportKey, [...PRIVATE_REPORT_KEYS])),
  );
  return or(
    open,
    ownPapers(actor.userId),
    ...(reach === 'before_project' ? [isNull(documents.projectId)] : []),
  );
}
