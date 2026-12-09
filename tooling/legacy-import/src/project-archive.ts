// Step 16 archive file (owner Q1, Q7): what is not moved, kept read-only beside the reports
// (git-ignored): the projects not moved, deleted tasks, every task's old history log, the
// old step list, team rows with their role names, chat, and each project's priority.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Old } from './05-projects.js';
import type { Ledger } from './shared.js';
import { reportsDir } from './shared.js';

export function writeArchive(data: Old, ledger: Ledger): void {
  const moved = ledger.ids('projects', 'moved');
  const dir = join(reportsDir, 'archive');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `projects-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  const archive = {
    projects_not_moved: data.projects.filter((p) => !moved.has(String(p.id))),
    project_details: data.projects.map((p) => ({
      id: p.id,
      project_number: p.project_number,
      priority: p.priority,
      progress_percentage: p.progress_percentage,
      description: p.description,
      default_transitions: p.default_transitions,
      excluded_step_ids: p.excluded_step_ids,
    })),
    project_tasks_deleted: data.project_tasks.filter((t) => t.deleted_at !== null),
    project_task_history: data.project_tasks
      .filter((t) => t.deleted_at === null)
      .map((t) => ({ id: t.id, project_id: t.project_id, activity_log: t.activity_log })),
    workflow_steps: data.workflow_steps,
    project_team_members: data.project_team_members,
    project_chat_messages: data.project_chat_messages,
  };
  writeFileSync(file, JSON.stringify(archive, null, 2));
  process.stdout.write(`Archive: ${file}\n`);
}
