import type { TaskActivity } from '@oneohm/api-contracts';
import { type DatabaseExecutor, projectActivities, projectTasks, users } from '@oneohm/database';
import { and, desc, eq, inArray } from 'drizzle-orm';
import type { Actor } from '../../common/auth/actor';
import { userRefOf } from '../../common/photo-url';

/** How much history a task screen shows. */
export const TIMELINE_ENTRIES = 10;

/**
 * The history for a task screen (PRD 4.2): this task's own lines, however old (QA F46),
 * with the project's latest lines around them. Staff see the whole project, partner crews
 * only the lines about their own tasks there.
 */
export async function taskTimeline(
  db: DatabaseExecutor,
  actor: Pick<Actor, 'userId' | 'kind'>,
  task: { readonly id: string; readonly projectId: string },
): Promise<TaskActivity[]> {
  let own: string[] | null = null;
  if (actor.kind === 'partner') {
    const rows = await db
      .select({ id: projectTasks.id })
      .from(projectTasks)
      .where(
        and(
          eq(projectTasks.projectId, task.projectId),
          eq(projectTasks.assigneeUserId, actor.userId),
        ),
      );
    own = rows.map((row) => row.id);
    if (own.length === 0) return [];
  }
  const columns = {
    id: projectActivities.id,
    kind: projectActivities.kind,
    message: projectActivities.message,
    taskId: projectActivities.taskId,
    userId: projectActivities.userId,
    userName: users.fullName,
    userAvatar: users.avatarDocumentId,
    createdAt: projectActivities.createdAt,
  };
  const read = (where: ReturnType<typeof and>) =>
    db
      .select(columns)
      .from(projectActivities)
      .leftJoin(users, eq(users.id, projectActivities.userId))
      .where(where)
      .orderBy(desc(projectActivities.createdAt))
      .limit(TIMELINE_ENTRIES);
  const [mine, latest] = await Promise.all([
    read(
      and(eq(projectActivities.projectId, task.projectId), eq(projectActivities.taskId, task.id)),
    ),
    read(
      and(
        eq(projectActivities.projectId, task.projectId),
        own ? inArray(projectActivities.taskId, own) : undefined,
      ),
    ),
  ]);
  const seen = new Set<string>();
  const rows = [...mine, ...latest]
    .filter((row) => !seen.has(row.id) && Boolean(seen.add(row.id)))
    .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime());
  return rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    message: row.message,
    taskId: row.taskId,
    user: row.userId && row.userName ? userRefOf(row.userId, row.userName, row.userAvatar) : null,
    createdAt: row.createdAt.toISOString(),
  }));
}
