// People who were in the new app before the staff import (the owner). Their old login is linked
// so later steps can point at them, but the import never changes or deletes them.
import type pg from 'pg';
import { phoneE164 } from './shared.js';

/** Kept apart from the area 'staff': undo deletes the users of 'staff' only. */
export const LINK_AREA = 'staff-link';

interface Existing {
  readonly id: string;
  readonly email: string | null;
  readonly phone_e164: string | null;
}

/** Old user id → the id of the same person already in the new app. */
export async function findLinks(old: pg.Client, target: pg.Client): Promise<Map<string, string>> {
  const existing = (await target.query<Existing>('select id, email, phone_e164 from users')).rows;
  // Every old login with a staff role, also those without a staff profile.
  const logins = await old.query<{ id: string; email: string | null; phone: string | null }>(`
    select id, email, phone from users u where deleted_at is null and (
      exists (select 1 from employee_profiles e where e.user_id = u.id) or
      exists (select 1 from user_roles r where r.user_id = u.id and r.role <> 'customer'))`);
  const links = new Map<string, string>();
  for (const login of logins.rows) {
    const phone = phoneE164(login.phone);
    const email = login.email?.trim().toLowerCase();
    const same = existing.filter(
      (x) => (phone && x.phone_e164 === phone) || (email && x.email?.toLowerCase() === email),
    );
    if (same.length > 1) throw new Error(`Old user ${login.id} matches two people in the new app.`);
    if (same[0]) links.set(login.id, same[0].id);
  }
  return links;
}

/** One value that changes when any of these people, their roles or their profile change. */
export async function fingerprint(target: pg.Client, ids: readonly string[]): Promise<string> {
  const r = await target.query<{ print: string }>(
    `select md5(coalesce(string_agg(concat_ws('|', to_jsonb(u), to_jsonb(p),
       (select string_agg(role_id::text, ',' order by role_id) from user_roles where user_id = u.id)),
       '#' order by u.id), '')) as print
     from users u left join person_profiles p on p.user_id = u.id where u.id = any($1::uuid[])`,
    [ids],
  );
  return r.rows[0]?.print ?? '';
}
