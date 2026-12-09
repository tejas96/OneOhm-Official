// Step 12 — staff and roles. Owner decisions: docs/migration/specs/staff-profile-fields.md
// (directors → admin, departments covered by roles, inactive staff imported as inactive,
// archived users skipped, "Dispatch Team" kept as one user, old passwords not carried).
// Needs the target schema with person_profiles (branch feat/staff-profile-fields).
//   NEW_DATABASE_URL=… pnpm --filter @oneohm/legacy-import exec tsx src/01-staff.ts [--undo]
import { connect, ensureShared, Ledger, mapped, one, phoneE164, remember, tidy } from './shared.js';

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
  const ledger = new Ledger(AREA, { users: rows.length });
  const roleIds = new Map(
    (await target.query<{ key: string; id: string }>('select key, id from roles')).rows.map((r) => [
      r.key,
      r.id,
    ]),
  );

  for (const s of rows) {
    if (s.deleted_at) {
      ledger.note('users', s.id, 'skipped', 'archived user, never logged in (owner: skip)');
      continue;
    }
    try {
      const newId = await importOne(target, s, roleIds);
      ledger.note('users', s.id, 'moved', 'staff', newId);
    } catch (e) {
      ledger.note('users', s.id, 'failed', (e as Error).message);
    }
  }
  const moved = await target.query<{ n: string }>(
    "select count(*) n from legacy_import.id_map where area = $1 and new_table = 'users'",
    [AREA],
  );
  ledger.total(
    'staff users in new system',
    rows.filter((r) => !r.deleted_at).length,
    moved.rows[0]?.n ?? 0,
  );
  const ok = ledger.finish();
  await close(old, target);
  process.exitCode = ok ? 0 : 1;
}

async function importOne(target: import('pg').Client, s: OldStaff, roleIds: Map<string, string>) {
  const phone = phoneE164(s.phone);
  if (!phone) throw new Error('no valid Indian mobile');
  const roles = newRoles(s);
  if (!roles.length) throw new Error('no role maps to the new system');
  await target.query('begin');
  try {
    let id = await mapped(target, 'users', s.id, 'users');
    const values = [
      fullName(s),
      s.email?.trim().toLowerCase() || null,
      tidy(s.employee_id) ?? null,
      phone,
      designation(s.designation) ?? null,
      s.status === 'active' ? 'active' : 'inactive',
      s.last_login_at,
    ];
    if (id) {
      await target.query(
        `update users set full_name=$2, email=$3, employee_code=$4, phone_e164=$5, designation=$6,
           status=$7, last_active_at=$8, updated_at=now() where id=$1`,
        [id, ...values],
      );
    } else {
      const r = await target.query<{ id: string }>(
        `insert into users (full_name, email, employee_code, phone_e164, designation, status, last_active_at, created_at)
         values ($1,$2,$3,$4,$5,$6,$7,$8) returning id`,
        [...values, s.created_at],
      );
      id = one(r.rows, 'the new user id').id;
      await remember(target, AREA, 'users', s.id, 'users', id);
    }
    await target.query('delete from user_roles where user_id=$1', [id]);
    for (const key of roles) {
      const roleId = roleIds.get(key);
      if (!roleId) throw new Error(`role ${key} missing in target`);
      await target.query('insert into user_roles (user_id, role_id) values ($1,$2)', [id, roleId]);
    }
    await upsertProfile(target, id, s, roles.includes('reseller'));
    if (roles.includes('reseller') && s.commission_percentage) {
      await target.query(
        `insert into commission_rules (reseller_user_id, basis, rate_bp) values ($1,'percent',$2)
         on conflict (reseller_user_id) do update set rate_bp = excluded.rate_bp`,
        [id, Math.round(Number(s.commission_percentage) * 100)],
      );
    }
    await target.query('commit');
    return id;
  } catch (e) {
    await target.query('rollback');
    throw e;
  }
}

async function upsertProfile(
  target: import('pg').Client,
  id: string,
  s: OldStaff,
  reseller: boolean,
) {
  const gender = ['female', 'male', 'other'].includes(s.gender ?? '') ? s.gender : null;
  const pin = /^[1-9]\d{5}$/.test(s.pincode ?? '') ? s.pincode : null;
  await target.query(
    `insert into person_profiles (user_id, date_of_birth, gender, address_line, city, state, pincode,
       alternate_phone_e164, joined_on, experience_years, profession, firm_name, firm_code, firm_contact_person, firm_gstin)
     values ($1,$2,$3,$4,$5,coalesce($6,'Maharashtra'),$7,$8,$9,$10,$11,$12,$13,$14,$15)
     on conflict (user_id) do update set date_of_birth=excluded.date_of_birth, gender=excluded.gender,
       address_line=excluded.address_line, city=excluded.city, state=excluded.state, pincode=excluded.pincode,
       alternate_phone_e164=excluded.alternate_phone_e164, joined_on=excluded.joined_on,
       experience_years=excluded.experience_years, profession=excluded.profession, firm_name=excluded.firm_name,
       firm_code=excluded.firm_code, firm_contact_person=excluded.firm_contact_person, firm_gstin=excluded.firm_gstin,
       updated_at=now()`,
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

async function undo(target: import('pg').Client): Promise<void> {
  const ids = (
    await target.query<{ new_id: string }>(
      "select new_id from legacy_import.id_map where area=$1 and new_table='users'",
      [AREA],
    )
  ).rows.map((r) => r.new_id);
  await target.query('begin');
  await target.query('delete from users where id = any($1::uuid[])', [ids]);
  await target.query('delete from legacy_import.id_map where area=$1', [AREA]);
  await target.query('commit');
  process.stdout.write(
    `Undo: removed ${ids.length} imported staff users (roles, profiles, rules cascade).\n`,
  );
}

async function close(...clients: import('pg').Client[]) {
  for (const c of clients) await c.end();
}

void main();
