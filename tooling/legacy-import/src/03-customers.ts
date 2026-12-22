// Step 14 — customers, sites and leads (+ follow-ups). Owner decisions:
// docs/migration/specs/customers-decisions.md. Needs the target schema from branch
// feat/customer-fields (migrations 0115–0116) and Steps 12–13 already imported.
//   NEW_DATABASE_URL=… PEOPLE_ENCRYPTION_KEY=… LEADS_NEW_OWNER=… \
//     pnpm exec tsx src/03-customers.ts [--undo]
// PEOPLE_ENCRYPTION_KEY is the server key; only a copy with the practice mark may leave it out.
import type pg from 'pg';
import { assertNobodyTwice } from './customer-checks.js';
import { importHistory, nextActions } from './customer-history.js';
import { type Ctx, importCustomer, importLead, importSite, type Row } from './customer-import.js';
import { type LeadStage, leadStage } from './customer-map.js';
import { claimRun, releaseRun } from './guard.js';
import { readLeadOwners } from './lead-owner.js';
import { commitIfComplete, connect, ensureShared, groupBy, Ledger, one } from './shared.js';
import { peopleKey } from './target-key.js';

const AREA = 'customers';
const ORGANISATION = ['residential_apartment', 'commercial', 'industrial', 'institutional'];

async function readOld(old: pg.Client) {
  const all = (sql: string) => old.query<Row>(sql).then((r) => r.rows);
  return {
    customer_profiles: await all('select * from customer_profiles order by created_at'),
    customer_properties: await all(`
      select p.*,
        (select min(pr.created_at) from projects pr where pr.property_id = p.id) as project_at,
        exists (select 1 from quotes q where q.property_id = p.id and q.deleted_at is null
                and q.status in ('sent','accepted')) as quote_sent,
        exists (select 1 from quotes q where q.property_id = p.id and q.deleted_at is null) as any_quote
      from customer_properties p order by p.created_at`),
    followups: await all('select * from followups order by scheduled_at'),
  };
}
type Old = Awaited<ReturnType<typeof readOld>>;

async function context(target: pg.Client): Promise<Ctx> {
  const map = (oldTable: string, newTable: string) =>
    target
      .query<{ old_id: string; new_id: string }>(
        'select old_id, new_id from legacy_import.id_map where old_table=$1 and new_table=$2',
        [oldTable, newTable],
      )
      .then((r) => new Map(r.rows.map((x) => [x.old_id, x.new_id])));
  const key = await peopleKey(
    target,
    process.env.PEOPLE_ENCRYPTION_KEY,
    process.env.PEOPLE_KEY_FINGERPRINT,
  );
  const msedcl = one(
    (await target.query<{ id: string }>("select id from discoms where code='MSEDCL'")).rows,
    'MSEDCL',
  ).id;
  const groups = await target.query<{ id: string; name: string }>(
    'select id, name from customer_groups',
  );
  const numbers = await target.query<{ key: string }>(
    "select upper(regexp_replace(consumer_number, '[^A-Za-z0-9]', '', 'g')) as key from properties where consumer_number is not null",
  );
  const partners = await target.query<{ id: string; name: string }>(
    'select id, name from lending_partners where active',
  );
  return {
    target,
    users: await map('users', 'users'),
    owners: await readLeadOwners(target, process.env.LEADS_NEW_OWNER),
    offices: await map('discoms', 'discom_offices'),
    msedcl,
    key,
    groups: new Map(groups.rows.map((g) => [g.name.toLowerCase(), g.id])),
    numbers: new Set(numbers.rows.map((n) => n.key)),
    partners: new Map(partners.rows.map((p) => [p.name.toLowerCase(), p.id])),
    switchDay:
      process.env.SWITCH_DAY ?? new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10),
  };
}

async function main(): Promise<void> {
  const { old, target } = connect();
  await old.connect();
  await target.connect();
  await ensureShared(target);
  if (process.argv.includes('--undo')) return undo(target).finally(() => close(old, target));
  const data = await readOld(old);
  const ledger = new Ledger(
    AREA,
    Object.fromEntries(Object.entries(data).map(([t, r]) => [t, r.length])),
  );
  const ctx = await context(target);
  await target.query('begin');
  try {
    await claimRun(target, AREA);
    await assertNobodyTwice(target, data.customer_profiles);
    const expected = await importAll(ctx, data, ledger);
    // The totals are checked inside the transaction: a run that does not add up saves nothing.
    await checkTotals(target, data, expected, ledger);
    await commitIfComplete(target, ledger);
  } catch (e) {
    await target.query('rollback');
    await close(old, target);
    throw e;
  }
  await close(old, target);
}

/** What one run gathers while it imports. */
interface Run {
  readonly ctx: Ctx;
  readonly ledger: Ledger;
  readonly followupsOf: Map<string, Row[]>;
  readonly next: ReturnType<typeof nextActions>;
  readonly stages: Record<string, number>;
  readonly leadOf: Map<string, string>;
  refused: number;
  guessed: number;
}

async function importAll(ctx: Ctx, data: Old, ledger: Ledger) {
  const sitesOf = groupBy(data.customer_properties, (s) => String(s.customer_id));
  const run: Run = {
    ctx,
    ledger,
    followupsOf: groupBy(data.followups, (f) => String(f.property_id ?? `c:${f.customer_id}`)),
    next: nextActions(data.followups),
    stages: {},
    leadOf: new Map(),
    refused: 0,
    guessed: 0,
  };
  for (const c of data.customer_profiles) await importOne(run, c, sitesOf.get(c.id) ?? []);
  for (const f of data.followups) {
    const leadId = run.leadOf.get(f.id);
    if (!leadId) ledger.note('followups', f.id, 'failed', 'no lead for its customer or site');
    else
      ledger.note(
        'followups',
        f.id,
        'moved',
        'lead history',
        await importHistory(ctx, leadId, null, f),
      );
  }
  process.stdout.write(
    `Aadhaar refused by the check: ${run.refused}. Districts not from PIN: ${run.guessed}.\n`,
  );
  return run.stages;
}

/** One customer, each of their sites with its lead, or one site-less lead. */
async function importOne(run: Run, c: Row, sites: Row[]) {
  const organisation = sites.some((s) => ORGANISATION.includes(String(s.property_type)));
  const { id: customerId, aadhaarRefused } = await importCustomer(run.ctx, c, organisation);
  run.refused += aadhaarRefused ? 1 : 0;
  run.ledger.note('customer_profiles', c.id, 'moved', 'customer', customerId);
  const loose = run.followupsOf.get(`c:${c.id}`) ?? [];
  const looseNext = run.next.get(`c:${c.id}`) ?? null;
  const labels = new Set<string>();
  for (const [i, s] of sites.entries()) {
    const site = await importSite(run.ctx, customerId, s, labels);
    run.guessed += site.districtGuessed ? 1 : 0;
    const own = [...(run.followupsOf.get(s.id) ?? []), ...(i === 0 ? loose : [])];
    const stage = siteStage(s, own.length > 0);
    const next = run.next.get(s.id) ?? (i === 0 ? looseNext : null);
    const ids = { customerId, propertyId: site.id };
    const leadId = await importLead(run.ctx, c, s, ids, { stage, wonAt: s.project_at, next });
    count(run, stage, own, leadId);
    await importHistory(run.ctx, leadId, s);
    run.ledger.note('customer_properties', s.id, 'moved', `site + lead (${stage})`, site.id);
  }
  if (sites.length === 0) {
    const stage: LeadStage = loose.length > 0 ? 'contacted' : 'new';
    const ids = { customerId, propertyId: null };
    const leadId = await importLead(run.ctx, c, null, ids, { stage, wonAt: null, next: looseNext });
    count(run, stage, loose, leadId);
  }
}

function count(run: Run, stage: LeadStage, followups: Row[], leadId: string) {
  run.stages[stage] = (run.stages[stage] ?? 0) + 1;
  for (const f of followups) run.leadOf.set(f.id, leadId);
}

const siteStage = (s: Row, anyFollowup: boolean) =>
  leadStage({
    hasProject: s.project_at !== null,
    lost: s.status === 'lost',
    quoteSent: s.quote_sent === true,
    surveyOrVisit: s.survey_done === true || s.site_visit_done === true,
    anyQuote: s.any_quote === true,
    anyFollowup,
  });

async function checkTotals(
  target: pg.Client,
  data: Old,
  stages: Record<string, number>,
  ledger: Ledger,
) {
  const { rows } = await target.query<{ stage: string; n: string }>(
    `select l.stage, count(*) n from legacy_import.id_map m join leads l on l.id = m.new_id
     where m.area = $1 and m.new_table = 'leads' group by 1`,
    [AREA],
  );
  const got = new Map(rows.map((r) => [r.stage, Number(r.n)]));
  ledger.total(
    'leads',
    data.customer_properties.length +
      data.customer_profiles.filter(
        (c) => !data.customer_properties.some((s) => s.customer_id === c.id),
      ).length,
    [...got.values()].reduce((a, b) => a + b, 0),
  );
  for (const [stage, n] of Object.entries(stages))
    ledger.total(`leads at ${stage}`, n, got.get(stage) ?? 0);
  await checkOwners(target, ledger);
}

/** Every open lead has an active owner; how many the new owner got; how many need a role. */
async function checkOwners(target: pg.Client, ledger: Ledger) {
  const { rows } = await target.query<{ none: number; moved: number; no_role: number }>(
    `select count(*) filter (where u.id is null)::int as none,
       count(*) filter (where l.notes ~ '(^|\n)Owner in the old app: ')::int as moved,
       count(*) filter (where u.id is not null and not exists (
         select 1 from user_roles ur
         join roles r on r.id = ur.role_id and r.archived_at is null
         join role_capabilities rc on rc.role_id = r.id and rc.capability = 'leads.manage'
         where ur.user_id = u.id))::int as no_role
     from legacy_import.id_map m join leads l on l.id = m.new_id
     left join users u on u.id = l.owner_user_id and u.status = 'active'
     where m.area = $1 and m.new_table = 'leads' and l.stage not in ('won', 'lost')`,
    [AREA],
  );
  const found = one(rows, 'the lead owners');
  ledger.total('open leads without an active owner', 0, found.none);
  process.stdout.write(
    `Open leads given to the new owner: ${found.moved}. Open leads whose owner needs a role that manages leads: ${found.no_role}.\n`,
  );
}

async function undo(target: pg.Client): Promise<void> {
  const ids = (t: string) =>
    target
      .query<{ new_id: string }>(
        'select new_id from legacy_import.id_map where area=$1 and new_table=$2',
        [AREA, t],
      )
      .then((r) => r.rows.map((x) => x.new_id));
  await target.query('begin');
  await releaseRun(target, AREA);
  for (const t of ['lead_activities', 'leads', 'customer_contacts', 'properties', 'customers']) {
    await target.query(`delete from ${t} where id = any($1::uuid[])`, [await ids(t)]);
  }
  // Groups the import made, unless a customer added since then uses one.
  const groups = await target.query(
    `delete from customer_groups g where g.id = any($1::uuid[])
     and not exists (select 1 from customers c where c.group_id = g.id)`,
    [await ids('customer_groups')],
  );
  await target.query('delete from legacy_import.id_map where area=$1', [AREA]);
  await target.query('commit');
  process.stdout.write(
    `Undo: removed imported customers, sites, leads, contacts, history and ${groups.rowCount ?? 0} groups.\n`,
  );
}

async function close(...clients: pg.Client[]) {
  for (const c of clients) await c.end();
}

void main();
