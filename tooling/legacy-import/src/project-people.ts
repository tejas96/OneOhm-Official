// Step 16 people: the project's team, its manager (owner Q13) and who gets each open task
// (owner Q10).
import type { Planned, Row } from './project-steps.js';
import type { ProjectCtx } from './project-write.js';

/** The old team, only people moved in Step 12 who are still active. */
export function teamOf(ctx: ProjectCtx, rows: readonly Row[]): string[] {
  const ids = rows
    .filter((m) => m.deleted_at === null)
    .map((m) => ctx.users.get(String(m.user_id)))
    .filter((u): u is string => !!u && !!ctx.people.get(u)?.active);
  return [...new Set(ids)];
}

/** Q13: an active old manager stays; otherwise the owner's default manager. */
export function managerOf(ctx: ProjectCtx, rows: readonly Row[]): string {
  const old = rows.find((m) => m.deleted_at === null && m.is_project_manager === true);
  const id = old ? ctx.users.get(String(old.user_id)) : undefined;
  return id && ctx.people.get(id)?.active ? id : ctx.defaultManager;
}

/** Q10: the old person if active with the role, else a team member with it, else nobody. */
export function assignee(
  ctx: ProjectCtx,
  p: Planned,
  team: readonly string[],
  load: Map<string, number>,
) {
  const fits = (u: string | undefined) =>
    !!u && !!ctx.people.get(u)?.active && !!ctx.people.get(u)?.roles.has(p.template.role_key);
  const old = p.old.map((t) => ctx.users.get(String(t.assigned_to_user_id))).find(fits);
  const pick =
    old ?? team.filter(fits).sort((a, b) => (load.get(a) ?? 0) - (load.get(b) ?? 0))[0] ?? null;
  if (pick) load.set(pick, (load.get(pick) ?? 0) + 1);
  return pick;
}
