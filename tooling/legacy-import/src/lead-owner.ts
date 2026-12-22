// Who owns an imported lead. Owner decisions: docs/migration/specs/customers-decisions.md.
import type pg from 'pg';
import type { Row } from './customer-import.js';

export interface LeadOwners {
  /** Active people in the new app. */
  readonly active: ReadonlySet<string>;
  readonly names: ReadonlyMap<string, string>;
  /** Who gets the open leads of people who have left (LEADS_NEW_OWNER). */
  readonly newOwner: string | null;
}

/** The people in the new app, and the one LEADS_NEW_OWNER (an email) names. */
export async function readLeadOwners(
  target: pg.Client,
  email: string | undefined,
): Promise<LeadOwners> {
  const { rows } = await target.query<{
    id: string;
    full_name: string;
    email: string | null;
    status: string;
    can: boolean;
  }>(
    // `can` is the app's own rule for a lead owner: a staff role that manages leads.
    `select u.id, u.full_name, u.email, u.status, exists (
       select 1 from user_roles ur
       join roles r on r.id = ur.role_id and r.archived_at is null and r.kind = 'staff'
       join role_capabilities rc on rc.role_id = r.id and rc.capability = 'leads.manage'
       where ur.user_id = u.id) as can
     from users u`,
  );
  const wanted = email?.trim().toLowerCase();
  const found = wanted ? rows.find((u) => u.email?.toLowerCase() === wanted) : undefined;
  if (wanted && !(found?.status === 'active' && found.can))
    throw new Error(
      'LEADS_NEW_OWNER must be the email of an active person whose role manages leads. Nothing was saved.',
    );
  return {
    active: new Set(rows.filter((u) => u.status === 'active').map((u) => u.id)),
    names: new Map(rows.map((u) => [u.id, u.full_name])),
    newOwner: found?.id ?? null,
  };
}

/**
 * The person assigned, else whoever created the lead. An open lead needs someone who still
 * works here, so one without goes to the new owner; `before` then names the old one. A won or
 * lost lead keeps its person: it is history.
 */
export function leadOwner(
  users: ReadonlyMap<string, string>,
  owners: LeadOwners,
  c: Row,
  open: boolean,
): { id: string | null; before: string | null } {
  const old = users.get(String(c.assignee_id)) ?? users.get(String(c.created_by)) ?? null;
  if (!open || (old && owners.active.has(old))) return { id: old, before: null };
  if (!owners.newOwner)
    throw new Error(
      'Some open leads belong to people who have left. Set LEADS_NEW_OWNER to the email of the person who gets them. Nothing was saved.',
    );
  return { id: owners.newOwner, before: old ? (owners.names.get(old) ?? null) : null };
}
