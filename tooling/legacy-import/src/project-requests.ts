// Step 16 DISCOM change requests kept inside old sites (owner Q6): each one becomes a history
// note on the site's new project, or on the site's lead when it has no project.
import type { Old } from './05-projects.js';
import { changeRequestNote } from './project-notes.js';
import type { Row } from './project-steps.js';
import { AREA, type ProjectCtx } from './project-write.js';
import { type Ledger, mapped, remember } from './shared.js';

/** Q6: a history note on the site's project, else on the site's lead. */
export async function importChangeRequests(
  ctx: ProjectCtx,
  data: Old,
  ledger: Ledger,
  moved: Map<string, string>,
) {
  const leads = await ctx.target.query<{ old_id: string; new_id: string }>(
    "select old_id, new_id from legacy_import.id_map where old_table='customer_properties' and new_table='leads'",
  );
  const leadOf = new Map(leads.rows.map((r) => [r.old_id, r.new_id]));
  for (const site of data.sites) {
    for (const [i, cr] of (site.change_requests as Row[]).entries()) {
      const oldId = `${String(site.id)}#${i}`;
      const message = changeRequestNote(cr, ctx.oldName(cr.requestedBy));
      const project = moved.get(String(site.id));
      if (project) {
        const { rows } = await ctx.target.query<{ id: string }>(
          `insert into project_activities (project_id, kind, message, created_at)
           select $1, 'update', $2, created_at from projects where id = $1 returning id`,
          [project, message],
        );
        ledger.note('site_change_requests', oldId, 'moved', 'project history note', rows[0]?.id);
        continue;
      }
      const lead = leadOf.get(String(site.id));
      if (!lead) {
        ledger.note('site_change_requests', oldId, 'failed', 'site has no project or lead');
        continue;
      }
      const id = await mapped(ctx.target, 'site_change_requests', oldId, 'lead_activities');
      if (id)
        await ctx.target.query('update lead_activities set note=$2 where id=$1', [id, message]);
      const { rows } = id
        ? { rows: [{ id }] }
        : await ctx.target.query<{ id: string }>(
            `insert into lead_activities (lead_id, kind, note, internal, created_at)
             select $1, 'note', $2, true, created_at from leads where id = $1 returning id`,
            [lead, message],
          );
      const newId = rows[0]?.id as string;
      await remember(ctx.target, AREA, 'site_change_requests', oldId, 'lead_activities', newId);
      ledger.note('site_change_requests', oldId, 'moved', 'lead history note', newId);
    }
  }
}
