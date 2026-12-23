// Step 15 — quotations. Owner decisions: docs/migration/step15-quotations-gap-register.md.
// Moves the accepted quotes and the latest sent quote of each site with no accepted one, each
// with its latest version, its OWN stored totals and lines (never re-priced). Everything else
// goes to the archive file. Needs the target schema from feat/quotation-notes (migration 0117)
// and Steps 12–14 imported, then 03c-new-products. Nothing is saved unless every total adds up.
//   NEW_DATABASE_URL=… pnpm exec tsx src/04-quotations.ts [--undo]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type pg from 'pg';
import { claimRun, releaseRun } from './guard.js';
import type { Product, Row } from './quote-map.js';
import { AREA, type QuoteCtx, writeQuote } from './quote-write.js';
import { commitIfComplete, connect, ensureShared, groupBy, Ledger, reportsDir } from './shared.js';

async function readOld(old: pg.Client) {
  const all = (sql: string) => old.query<Row>(sql).then((r) => r.rows);
  return {
    quotes: await all('select * from quotes order by quote_date, created_at'),
    quote_versions: await all('select * from quote_versions order by quote_id, version_number'),
  };
}
type Old = Awaited<ReturnType<typeof readOld>>;

/** Owner (Q1, Q3): accepted + the latest sent per site with no accepted; the rest archived. */
function choose(quotes: readonly Row[]) {
  const live = quotes.filter((q) => q.deleted_at === null && q.voided_at === null);
  const accepted = live.filter((q) => q.status === 'accepted');
  const acceptedSites = new Set(accepted.map((q) => String(q.property_id)));
  const latestSent = new Map<string, Row>();
  for (const q of live.filter((x) => x.status === 'sent')) {
    const site = String(q.property_id);
    if (!acceptedSites.has(site)) latestSent.set(site, q); // input is oldest → newest
  }
  const chosen = new Set([...accepted, ...latestSent.values()].map((q) => q.id));
  const why = (q: Row): string => {
    if (q.deleted_at !== null) return 'deleted in the old app (archived)';
    if (q.voided_at !== null) return `voided in the old app: ${q.void_reason ?? ''} (archived)`;
    if (q.status === 'draft') return 'draft (owner: archived)';
    if (q.status === 'rejected') return 'rejected (owner: archived)';
    if (acceptedSites.has(String(q.property_id)))
      return 'sent quote on a site that has an accepted quote (archived)';
    return 'older sent quote on the same site (archived)';
  };
  return { chosen, why };
}

async function context(target: pg.Client, data: Old): Promise<QuoteCtx> {
  const map = (oldTable: string, newTable: string) =>
    target
      .query<{ old_id: string; new_id: string }>(
        'select old_id, new_id from legacy_import.id_map where old_table=$1 and new_table=$2',
        [oldTable, newTable],
      )
      .then((r) => new Map(r.rows.map((x) => [x.old_id, x.new_id])));
  const catalog = await target.query<Product>(
    `select id, category::text, brand, wattage_wp wattage, min_wattage_wp min, max_wattage_wp max,
       rated_w "ratedW", coalesce(dcr, false) dcr, active from products
     where category in ('panel','inverter')`,
  );
  const kinds = await target.query<{ k: string }>(
    "select jsonb_object_keys(rates->'sites') k from rate_cards",
  );
  const products = await map('products', 'products');
  return {
    target,
    customers: await map('customer_profiles', 'customers'),
    properties: await map('customer_properties', 'properties'),
    leads: await map('customer_properties', 'leads'),
    users: await map('users', 'users'),
    products,
    catalog: catalog.rows,
    kinds: new Set(kinds.rows.map((r) => r.k)),
    ...popular(data, products, catalog.rows),
  };
}

/** How often each product is on old item lists, and the most used panels, for quotes with no brand. */
function popular(data: Old, products: Map<string, string>, catalog: readonly Product[]) {
  const counts = new Map<string, number>();
  for (const v of data.quote_versions) {
    const calc = (v.quote_snapshot as { calculation?: Record<string, unknown> }).calculation ?? {};
    const inv = (calc.inverters as { inverters?: unknown[] } | undefined)?.inverters ?? [];
    for (const item of [...((calc.panels as unknown[]) ?? []), ...inv]) {
      const id = products.get(String((item as { productId?: string }).productId));
      if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  const top = (keep: (p: Product) => boolean) => {
    const ids = catalog.filter(keep).map((p) => p.id);
    const best = ids.sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0))[0];
    if (!best) throw new Error('The catalog has no panel to fall back on.');
    return best;
  };
  return {
    uses: counts,
    popular: {
      dcr: top((p) => p.category === 'panel' && p.dcr),
      nonDcr: top((p) => p.category === 'panel' && !p.dcr),
    },
  };
}

const KEEP_PRODUCTS = new URL(
  '../../../packages/database/migrations/0122_quotation_products.sql',
  import.meta.url,
);

async function main(): Promise<void> {
  const { old, target } = connect();
  await old.connect();
  await target.connect();
  await ensureShared(target);
  if (process.argv.includes('--undo')) return undo(target).finally(() => close(old, target));
  const data = await readOld(old);
  const ledger = new Ledger(AREA, {
    quotes: data.quotes.length,
    quote_versions: data.quote_versions.length,
  });
  const ctx = await context(target, data);
  await target.query('begin');
  try {
    await claimRun(target, AREA);
    await importAll(ctx, data, ledger);
    // Each quotation keeps its products as they are now, like every quotation before it.
    await target.query(readFileSync(KEEP_PRODUCTS, 'utf8'));
    await checkTotals(target, data, ledger);
    await commitIfComplete(target, ledger);
  } catch (e) {
    await target.query('rollback');
    throw e;
  } finally {
    await close(old, target);
  }
  writeArchive(data);
}

async function importAll(ctx: QuoteCtx, data: Old, ledger: Ledger) {
  const { chosen, why } = choose(data.quotes);
  const versionsOf = groupBy(data.quote_versions, (v) => String(v.quote_id));
  const tally = { guessed: 0, summaries: 0 };
  for (const q of data.quotes) {
    const versions = versionsOf.get(q.id) ?? [];
    const latest = versions.at(-1);
    if (chosen.has(q.id) && latest) await moveOne(ctx, ledger, tally, q, versions, latest);
    else {
      ledger.note('quotes', q.id, 'skipped', latest ? why(q) : 'no version (archived)');
      for (const v of versions)
        ledger.note('quote_versions', v.id, 'skipped', 'quote not moved (archived)');
    }
  }
  process.stdout.write(
    `Totals-only quotes given summary lines: ${tally.summaries}. Of them, product picked without a brand: ${tally.guessed}.\n`,
  );
}

/** One chosen quote; a failure is noted with its reason and the run goes on. */
async function moveOne(
  ctx: QuoteCtx,
  ledger: Ledger,
  tally: { guessed: number; summaries: number },
  q: Row,
  versions: readonly Row[],
  latest: Row,
) {
  await ctx.target.query('savepoint quote');
  try {
    const written = await writeQuote(ctx, q, latest, versions);
    tally.guessed += written.guessed ? 1 : 0;
    tally.summaries += written.itemList ? 0 : 1;
    ledger.note('quotes', q.id, 'moved', `quotation (${String(q.status)})`, written.id);
    for (const v of versions) {
      const older = 'older version of a moved quote (archived)';
      if (v === latest) ledger.note('quote_versions', v.id, 'moved', 'the quotation', written.id);
      else ledger.note('quote_versions', v.id, 'skipped', older);
    }
    await ctx.target.query('release savepoint quote');
  } catch (e) {
    await ctx.target.query('rollback to savepoint quote');
    const reason = e instanceof Error ? e.message : String(e);
    ledger.note('quotes', q.id, 'failed', reason);
    for (const v of versions) ledger.note('quote_versions', v.id, 'failed', reason);
  }
}

async function checkTotals(target: pg.Client, data: Old, ledger: Ledger) {
  const { chosen } = choose(data.quotes);
  const latest = new Map<string, Row>();
  for (const v of data.quote_versions) latest.set(String(v.quote_id), v);
  const paise = (v: unknown) => Math.round(Number(v) * 100);
  let total = 0;
  let effective = 0;
  for (const id of chosen) {
    const v = latest.get(id);
    total += paise(v?.final_price);
    effective += paise(v?.effective_price);
  }
  const { rows } = await target.query<Record<string, string>>(
    `select count(*) n, count(*) filter (where q.status='accepted') accepted,
       count(*) filter (where q.status='sent') sent, coalesce(sum(q.total_paise),0) total,
       coalesce(sum(q.effective_paise),0) effective,
       count(*) filter (where q.subtotal_paise - q.discount_paise + q.tax_paise <> q.total_paise
         or l.amount <> q.subtotal_paise or l.discount <> q.discount_paise or l.tax <> q.tax_paise
         or l.total <> q.total_paise or l.cost <> q.cost_paise) off
     from legacy_import.id_map m join quotations q on q.id = m.new_id
     left join lateral (select sum(amount_paise) amount, sum(discount_paise) discount,
       sum(tax_paise) tax, sum(total_paise) total, sum(cost_paise) cost
       from quotation_lines where quotation_id = q.id) l on true
     where m.area = $1 and m.new_table = 'quotations'`,
    [AREA],
  );
  const got = rows[0] ?? {};
  const want = data.quotes.filter((q) => chosen.has(q.id));
  ledger.total('quotations', want.length, Number(got.n));
  ledger.total(
    'accepted',
    want.filter((q) => q.status === 'accepted').length,
    Number(got.accepted),
  );
  ledger.total('sent', want.filter((q) => q.status === 'sent').length, Number(got.sent));
  ledger.total('total price, paise', total, Number(got.total));
  ledger.total('effective price, paise', effective, Number(got.effective));
  ledger.total('quotations whose lines do not add up', 0, Number(got.off));
}

/** Owner: Archive — every quote and version not moved, kept read-only beside the reports. */
function writeArchive(data: Old) {
  const { chosen } = choose(data.quotes);
  const dir = join(reportsDir, 'archive');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `quotations-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  const latest = new Map<string, string>();
  for (const v of data.quote_versions) latest.set(String(v.quote_id), v.id);
  writeFileSync(
    file,
    JSON.stringify(
      {
        quotes: data.quotes.filter((q) => !chosen.has(q.id)),
        quote_versions: data.quote_versions.filter(
          (v) => !chosen.has(String(v.quote_id)) || latest.get(String(v.quote_id)) !== v.id,
        ),
      },
      null,
      2,
    ),
  );
  process.stdout.write(`Archive: ${file}\n`);
}

async function undo(target: pg.Client): Promise<void> {
  await target.query('begin');
  await releaseRun(target, AREA);
  await target.query(
    `delete from quotations where id in
       (select new_id from legacy_import.id_map where area=$1 and new_table='quotations')`,
    [AREA],
  );
  await target.query('delete from legacy_import.id_map where area=$1', [AREA]);
  await target.query('commit');
  process.stdout.write('Undo: removed imported quotations with their lines and inverters.\n');
}

async function close(...clients: pg.Client[]) {
  for (const c of clients) await c.end();
}

void main();
