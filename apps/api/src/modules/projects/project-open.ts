import { type DatabaseExecutor, projects } from '@oneohm/database';
import { eq } from 'drizzle-orm';
import { conflict } from '../../common/http/errors';

/** Work on a cancelled project is over: its tasks and money can be read, not moved on. */
export async function assertNotCancelled(db: DatabaseExecutor, projectId: string): Promise<void> {
  const [project] = await db
    .select({ code: projects.code, status: projects.status })
    .from(projects)
    .where(eq(projects.id, projectId));
  if (project?.status === 'cancelled')
    throw conflict(
      `${project.code} is cancelled. Nothing more is done on it.`,
      'project_cancelled',
    );
}
