import { type DatabaseExecutor, projectActivities, projectTasks } from '@oneohm/database';
import { and, desc, eq } from 'drizzle-orm';

/** Files the same person adds within this time are one line in the history, not ten. */
const ONE_GO_MS = 30 * 60_000;

export const filesAddedLine = (title: string, name: string, count: number) =>
  count > 1 ? `${title}: ${count} files added.` : `${title}: file added (${name}).`;

/**
 * Says in the task's history that a file was added (QA A-41: after a photo the history still
 * read "Nothing has happened"). A set of photos updates one line, so it does not push the
 * rest of the history off the screen.
 */
export async function noteTaskFile(
  db: DatabaseExecutor,
  file: { readonly taskId: string; readonly name: string; readonly userId: string },
): Promise<void> {
  const [task] = await db
    .select({ title: projectTasks.title, projectId: projectTasks.projectId })
    .from(projectTasks)
    .where(eq(projectTasks.id, file.taskId));
  if (!task) return;
  const [last] = await db
    .select()
    .from(projectActivities)
    .where(
      and(
        eq(projectActivities.projectId, task.projectId),
        eq(projectActivities.taskId, file.taskId),
      ),
    )
    .orderBy(desc(projectActivities.createdAt))
    .limit(1);
  const same =
    last?.kind === 'task_file' &&
    last.userId === file.userId &&
    Date.now() - last.createdAt.getTime() < ONE_GO_MS;
  if (last && same) {
    const count = ((last.data as { count?: number } | null)?.count ?? 1) + 1;
    await db
      .update(projectActivities)
      .set({ message: filesAddedLine(task.title, file.name, count), data: { count } })
      .where(eq(projectActivities.id, last.id));
    return;
  }
  await db.insert(projectActivities).values({
    projectId: task.projectId,
    taskId: file.taskId,
    kind: 'task_file',
    message: filesAddedLine(task.title, file.name, 1),
    userId: file.userId,
    data: { count: 1 },
  });
}
