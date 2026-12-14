// Step 12 — staff and roles. Owner decisions: docs/migration/specs/staff-profile-fields.md
// (directors → admin, departments covered by roles, inactive staff imported as inactive,
// archived users skipped, "Dispatch Team" kept as one user, old passwords not carried).
// Needs the target schema with person_profiles (branch feat/staff-profile-fields).
//   NEW_DATABASE_URL=… pnpm --filter @oneohm/legacy-import exec tsx src/01-staff.ts [--undo]
import type pg from 'pg';
import { claimRun, releaseRun } from './guard.js';
import { connect, ensureShared, Ledger, one, phoneE164, remember, tidy } from './shared.js';
import { findLinks, fingerprint, LINK_AREA } from './staff-links.js';

const AREA = 'staff';

/** Old role code → new role keys. field_worker and pricing_viewer are handled separately. */
const ROLE_MAP: Record<string, string[]> = {
  sales_executive: ['sales'],
  execution: ['execution'],
  liaisoning: ['liaisoning'],
  loan: ['loan'],
  accounts_manager: ['accounts'],
  inventory_manager: ['procurement', 'store'],
  store: ['store'],
  '1dispatch_team': ['dispatch'],
  admin: ['admin'],
  super_admin: ['super_admin'],
  reseller: ['reseller'],
};
/** "Field worker" only meant "does field visits": the department decides the real role. */
const FIELD_WORKER_BY_DEPT: Record<string, string> = {
  sales: 'sales',
  execution: 'execution',
  management: 'admin',
};

type OldStaff = {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  status: string;
  deleted_at: Date | null;
  last_login_at: Date | null;
  created_at: Date;
  profile_kind: string;
  department: string | null;
  designation: string | null;
  employee_id: string | null;
  date_of_birth: string | null;
  gender: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  alternate_phone: string | null;
  joining_date: string | null;
  years_of_experience: number | null;
  current_profession: string | null;
  company_name: string | null;
  company_code: string | null;
  contact_person_name: string | null;
  gstin: string | null;
  commission_percentage: string | null;
  avatar_url: string | null;
  roles: string[] | null;
};

export function newRoles(s: Pick<OldStaff, 'roles' | 'department' | 'profile_kind'>): string[] {
  const old = (s.roles ?? []).filter((r) => r !== 'customer');
  if (s.profile_kind === 'reseller' || old.includes('reseller')) return ['reseller'];
  const keys = new Set<string>();
  for (const r of old) for (const k of ROLE_MAP[r] ?? []) keys.add(k);
  if (old.includes('field_worker')) {
    const byDept = FIELD_WORKER_BY_DEPT[(s.department ?? '').trim().toLowerCase()];
    if (byDept) keys.add(byDept);
  }
  return [...keys].sort();
}

const fixTypos = (t: string | undefined) => t?.replace(/Liasioning/gi, 'Liaisoning');
/** Owner: capitalise each word ("rutuja chavan" → "Rutuja Chavan"); the rest stays as typed. */
const capitalise = (t: string) =>
  t.replace(/(^|[\s-])(\p{Ll})/gu, (_, gap: string, c: string) => gap + c.toUpperCase());
const fullName = (s: OldStaff) => capitalise(tidy(`${s.first_name} ${s.last_name}`) ?? 'Unnamed');
/** Owner: the old "Field Worker" designation becomes "Sales Executive". */
const designation = (t: string | null) => {
  const d = fixTypos(tidy(t));
  return d && /^field worker$/i.test(d) ? 'Sales Executive' : d;
};

async function main(): Promise<void> {
  const { old, target } = connect();
  await old.connect();
  await target.connect();
  await ensureShared(target);
  if (process.argv.includes('--undo')) return undo(target).finally(() => close(old, target));

  const { rows } = await old.query<OldStaff>(`
    select u.id, u.first_name, u.last_name, u.email, u.phone, u.status, u.deleted_at, u.last_login_at,
           u.created_at, e.profile_kind, e.department, e.designation, e.employee_id, e.date_of_birth::text,
           e.gender, e.address, e.city, e.state, e.pincode, e.alternate_phone, e.joining_date::text,
           e.years_of_experience, e.current_profession, e.company_name, e.company_code,
           e.contact_person_name, e.gstin, e.commission_percentage::text, e.avatar_url,
           (select array_agg(r.role) from user_roles r where r.user_id = u.id) as roles
    from users u join employee_profiles e on e.user_id = u.id order by u.created_at`);
  let ok = false;
  await target.query('begin');
  try {
    await claimRun(target, AREA);
    ok = await importAll(old, target, rows);
    await target.query(ok ? 'commit' : 'rollback');
  } catch (e) {
    await target.query('rollback');
    throw e;
  } finally {
    await close(old, target);
  }
  process.stdout.write(ok ? 'Saved.\n' : 'Nothing was saved.\n');
  process.exitCode = ok ? 0 : 1;
}

/** All or nothing: returns false when any record failed, and the caller rolls back. */
async function importAll(old: pg.Client, target: pg.Client, rows: OldStaff[]): Promise<boolean> {
  const links = await findLinks(old, target);
  const linkedIds = [...new Set(links.values())];
  const before = await fingerprint(target, linkedIds);
  const staffIds = new Set(rows.map((r) => r.id));
  const loginOnly = [...links.keys()].filter((id) => !staffIds.has(id));
  const ledger = new Ledger(AREA, {
    users: rows.length,
    'users (no staff profile)': loginOnly.length,
  });
  for (const [oldId, id] of links) {
    await remember(target, LINK_AREA, 'users', oldId, 'users', id);
    ledger.note(
      staffIds.has(oldId) ? 'users' : 'users (no staff profile)',
      oldId,
      'skipped',
      'already in the new app: linked, not changed',
      id,
    );
  }
  const roleIds = new Map(
    (await target.query<{ key: string; id: string }>('select key, id from roles')).rows.map((r) => [
      r.key,
      r.id,
    ]),
  );
  for (const s of rows) {
    if (links.has(s.id)) continue;
    if (s.deleted_at) {
      ledger.note('users', s.id, 'skipped', 'archived user, never logged in (owner: skip)');
      continue;
    }
    await target.query('savepoint person');
    try {
      const newId = await importOne(target, s, roleIds);
      ledger.note('users', s.id, 'moved', 'staff', newId);
    } catch (e) {
      await target.query('rollback to savepoint person');
      ledger.note('users', s.id, 'failed', (e as Error).message);
    }
  }
  const moved = await target.query<{ n: string }>(
    "select count(*) n from legacy_import.id_map m join users u on u.id = m.new_id where m.area = $1 and m.new_table = 'users'",
    [AREA],
  );
  ledger.total(
    'staff users in new system',
    rows.filter((r) => !r.deleted_at && !links.has(r.id)).length,
    moved.rows[0]?.n ?? 0,
  );
  if ((await fingerprint(target, linkedIds)) !== before) {
    throw new Error('A person who was already in the new app was changed. Nothing was saved.');
  }
  return ledger.finish();
}

async function importOne(target: pg.Client, s: OldStaff, roleIds: Map<string, string>) {
  const phone = phoneE164(s.phone);
  if (!phone) throw new Error('no valid Indian mobile');
  const roles = newRoles(s);
  if (!roles.length) throw new Error('no role maps to the new system');
  const r = await target.query<{ id: string }>(
    `insert into users (full_name, email, employee_code, phone_e164, designation, status, last_active_at, created_at)
     values ($1,$2,$3,$4,$5,$6,$7,$8) returning id`,
    [
      fullName(s),
      s.email?.trim().toLowerCase() || null,
      tidy(s.employee_id) ?? null,
      phone,
      designation(s.designation) ?? null,
      s.status === 'active' ? 'active' : 'inactive',
      s.last_login_at,
      s.created_at,
    ],
  );
  const id = one(r.rows, 'the new user id').id;
  await remember(target, AREA, 'users', s.id, 'users', id);
  for (const key of roles) {
    const roleId = roleIds.get(key);
    if (!roleId) throw new Error(`role ${key} missing in target`);
    await target.query('insert into user_roles (user_id, role_id) values ($1,$2)', [id, roleId]);
  }
  await insertProfile(target, id, s, roles.includes('reseller'));
  if (roles.includes('reseller') && s.commission_percentage) {
    await target.query(
      "insert into commission_rules (reseller_user_id, basis, rate_bp) values ($1,'percent',$2)",
      [id, Math.round(Number(s.commission_percentage) * 100)],
    );
  }
  return id;
}

async function insertProfile(target: pg.Client, id: string, s: OldStaff, reseller: boolean) {
  const gender = ['female', 'male', 'other'].includes(s.gender ?? '') ? s.gender : null;
  const pin = /^[1-9]\d{5}$/.test(s.pincode ?? '') ? s.pincode : null;
  await target.query(
    `insert into person_profiles (user_id, date_of_birth, gender, address_line, city, state, pincode,
       alternate_phone_e164, joined_on, experience_years, profession, firm_name, firm_code, firm_contact_person, firm_gstin)
     values ($1,$2,$3,$4,$5,coalesce($6,'Maharashtra'),$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
    [
      id,
      s.date_of_birth,
      gender,
      tidy(s.address) ?? null,
      tidy(s.city) ?? null,
      tidy(s.state) ?? null,
      pin,
      phoneE164(s.alternate_phone) ?? null,
      s.joining_date,
      s.years_of_experience,
      tidy(s.current_profession) ?? null,
      reseller ? (tidy(s.company_name) ?? null) : null,
      reseller ? (tidy(s.company_code) ?? null) : null,
      reseller ? (tidy(s.contact_person_name) ?? null) : null,
      reseller ? (tidy(s.gstin)?.toUpperCase() ?? null) : null,
    ],
  );
}

/** Removes only the people this import created. People it linked (the owner) are never deleted. */
async function undo(target: pg.Client): Promise<void> {
  await target.query('begin');
  await releaseRun(target, AREA);
  const gone = await target.query(
    `delete from users where id in
       (select new_id from legacy_import.id_map where area = $1 and new_table = 'users')
     and id not in (select new_id from legacy_import.id_map where area = $2)`,
    [AREA, LINK_AREA],
  );
  await target.query('delete from legacy_import.id_map where area = any($1)', [[AREA, LINK_AREA]]);
  await target.query('commit');
  process.stdout.write(
    `Undo: removed ${gone.rowCount} imported staff users (roles, profiles, rules cascade).\n`,
  );
}

async function close(...clients: pg.Client[]) {
  for (const c of clients) await c.end();
}

void main();
