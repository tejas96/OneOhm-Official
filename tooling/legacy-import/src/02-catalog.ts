// Step 13 — catalog: products and prices, structure kinds, vendors, MSEDCL offices, the store.
// Owner decisions: docs/migration/specs/catalog-decisions.md. Needs the target schema from
// branch feat/catalog-fields (migration 0114).
//   NEW_DATABASE_URL=… pnpm --filter @oneohm/legacy-import exec tsx src/02-catalog.ts [--undo]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type pg from 'pg';
import { restoreBefore, saveBefore } from './catalog-before.js';
import { type OldProduct, productExtras, productRow, structurePerKwPaise } from './catalog-map.js';
import { importOffices, importStore, importStructures, importVendors } from './catalog-others.js';
import { claimRun, releaseRun } from './guard.js';
import { connect, ensureShared, Ledger, mapped, one, remember, reportsDir } from './shared.js';

const AREA = 'catalog';
/** productRow key → products column (wattageWp → wattage_wp). */
const column = (key: string) => key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const isStructure = (p: OldProduct) => p.type_code === 'mounting_structure';

type Old = Awaited<ReturnType<typeof readOld>>;

/** Everything Step 13 reads. The price is the active row with the latest start. */
async function readOld(old: pg.Client) {
  const all = (sql: string) => old.query(sql).then((r) => r.rows);
  const products: OldProduct[] = await all(`
    select p.id, p.name, p.code, p.description, p.model_number, p.unit_of_measure, p.product_warranty_years,
           p.performance_warranty_years, p.status, t.code as type_code, b.name as brand, p.specifications as spec,
           pp.id as price_id, pp.unit_price::text as price, pp.gst_rate::text as gst,
           pp.cost_multiplier::text as multiplier
    from products p join product_types t on t.id = p.product_type_id join brands b on b.id = p.brand_id
    left join lateral (select * from product_prices x where x.product_id = p.id and x.is_active
                       order by x.effective_from desc limit 1) pp on true
    order by p.code`);
  return {
    products,
    product_prices: await all('select * from product_prices order by product_id, effective_from'),
    brands: await all('select * from brands'),
    brand_product_types: await all('select * from brand_product_types'),
    product_types: await all('select * from product_types'),
    product_type_attributes: await all('select * from product_type_attributes'),
    vendors: await all('select * from vendors where deleted_at is null'),
    discoms: await all('select * from discoms where deleted_at is null'),
    warehouses: await all('select * from warehouses where deleted_at is null'),
    installation_pricing: await all('select * from installation_pricing'),
    quote_configurations: await all('select * from quote_configurations'),
  };
}

async function main(): Promise<void> {
  const { old, target } = connect();
  await old.connect();
  await target.connect();
  await ensureShared(target);
  if (process.argv.includes('--undo')) return undo(target).finally(() => close(old, target));

  const data = await readOld(old);
  const counts = Object.entries(data).map(([table, rows]) => [table, rows.length]);
  const ledger = new Ledger(AREA, Object.fromEntries(counts));
  let ok = false;
  await target.query('begin');
  try {
    await claimRun(target, AREA);
    await saveBefore(target);
    const removed = await removeStarters(target);
    await importAll(target, data, ledger);
    await checkTotals(target, data.products, ledger);
    process.stdout.write(`Starter products removed: ${removed}\n`);
    ok = ledger.finish();
    await target.query(ok ? 'commit' : 'rollback');
  } catch (e) {
    await target.query('rollback');
    throw e;
  } finally {
    await close(old, target);
  }
  if (ok) writeArchive(data);
  process.stdout.write(ok ? 'Saved.\n' : 'Nothing was saved.\n');
  process.exitCode = ok ? 0 : 1;
}

async function importAll(target: pg.Client, data: Old, ledger: Ledger) {
  for (const p of data.products.filter((x) => !isStructure(x))) {
    if (p.price === null) await skipUnpriced(target, p, ledger);
    else await importProduct(target, p, ledger);
  }
  await importStructures(target, data.products.filter(isStructure), ledger);
  const used = new Set(data.products.map((p) => p.price_id));
  for (const row of data.product_prices) {
    const current = used.has(row.id);
    const reason = current ? 'current price' : 'older price (archived)';
    ledger.note('product_prices', row.id, current ? 'moved' : 'skipped', reason);
  }
  const note = (table: keyof Old, outcome: 'moved' | 'skipped', reason: string) => {
    for (const row of data[table]) ledger.note(table, row.id, outcome, reason);
  };
  note('brands', 'moved', 'brand name on each product; extras archived');
  note('brand_product_types', 'skipped', 'archived (owner)');
  note('product_types', 'skipped', 'covered by fixed categories');
  note('product_type_attributes', 'skipped', 'covered by fixed spec fields');
  // Owner: the new Rate card prices quotes; the old pricing setup is kept for reference only.
  note('installation_pricing', 'skipped', 'archived (new Rate card prices quotes)');
  note('quote_configurations', 'skipped', 'archived (new Rate card prices quotes)');
  await importVendors(target, data.vendors, ledger);
  await importOffices(target, data.discoms, ledger);
  await importStore(target, data.warehouses, ledger);
}

async function checkTotals(target: pg.Client, products: OldProduct[], ledger: Ledger) {
  const { rows } = await target.query<{ n: string; paise: string }>(
    `select count(*) n, coalesce(sum(p.price_paise),0) paise from legacy_import.id_map m
     join products p on p.id = m.new_id where m.area = $1 and m.new_table = 'products'`,
    [AREA],
  );
  const goods = products.filter((p) => !isStructure(p) && p.price !== null);
  const expected = goods.reduce((sum, p) => sum + productRow(p).pricePaise, 0);
  ledger.total('priced panels and inverters in new system', goods.length, rows[0]?.n ?? 0);
  ledger.total('their prices, paise', expected, rows[0]?.paise ?? 0);
}

/** Owner (2026-12-09): a product the old app never priced is not imported. */
async function skipUnpriced(target: pg.Client, p: OldProduct, ledger: Ledger) {
  const id = await mapped(target, 'products', p.id, 'products');
  if (id) {
    await target.query('delete from products where id = $1', [id]);
    await target.query(
      "delete from legacy_import.id_map where old_table = 'products' and old_id = $1",
      [p.id],
    );
  }
  ledger.note('products', p.id, 'skipped', 'no price in the old app (owner: not imported)');
}

async function importProduct(target: pg.Client, p: OldProduct, ledger: Ledger) {
  const row = productRow(p);
  const columns = Object.keys(row).map(column);
  const values = Object.values(row);
  let id = await mapped(target, 'products', p.id, 'products');
  if (id) {
    const sets = columns.map((c, i) => `${c}=$${i + 2}`).join(', ');
    await target.query(`update products set ${sets}, updated_at = now() where id = $1`, [
      id,
      ...values,
    ]);
  } else {
    const marks = values.map((_, i) => `$${i + 1}`).join(',');
    const inserted = await target.query<{ id: string }>(
      `insert into products (${columns.join(', ')}) values (${marks}) returning id`,
      values,
    );
    id = one(inserted.rows, 'the new product id').id;
    await remember(target, AREA, 'products', p.id, 'products', id);
  }
  const reason = row.active ? row.category : `${row.category} (off new quotations)`;
  ledger.note('products', p.id, 'moved', reason, id);
}

/** Owner: remove the 10 starter products; one a quotation already uses is archived instead. */
async function removeStarters(target: pg.Client): Promise<number> {
  const { rows } = await target.query<{ id: string }>(
    "select id from products where brand = 'Starter catalog'",
  );
  let removed = 0;
  for (const { id } of rows) {
    await target.query('savepoint starter');
    try {
      await target.query('delete from products where id = $1', [id]);
      removed += 1;
    } catch {
      await target.query('rollback to savepoint starter');
      await target.query('update products set active = false where id = $1', [id]);
    }
  }
  return removed;
}

/** Owner: Archive — what the new app has no place for, kept read-only beside the reports. */
function writeArchive(data: Old) {
  const extras = data.products.map((p) => ({
    code: p.code,
    ...productExtras(p),
    ...(isStructure(p) ? { perKwPaise: structurePerKwPaise(p), multiplier: p.multiplier } : {}),
  }));
  const archived = {
    product_prices: data.product_prices,
    brands: data.brands,
    brand_product_types: data.brand_product_types,
    product_types: data.product_types,
    product_type_attributes: data.product_type_attributes,
    installation_pricing: data.installation_pricing,
    quote_configurations: data.quote_configurations,
    extras,
  };
  const dir = join(reportsDir, 'archive');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `catalog-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  writeFileSync(file, JSON.stringify(archived, null, 2));
  process.stdout.write(`Archive: ${file}\n`);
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
  for (const t of ['products', 'vendors', 'contractors', 'discom_offices']) {
    await target.query(`delete from ${t} where id = any($1::uuid[])`, [await ids(t)]);
  }
  await restoreBefore(target);
  await target.query('delete from legacy_import.id_map where area=$1', [AREA]);
  await target.query('commit');
  process.stdout.write(
    'Undo: removed imported products, vendors, contractor and offices. The starter products, the ' +
      'store and the rate card are back as they were before the import.\n',
  );
}

async function close(...clients: pg.Client[]) {
  for (const c of clients) await c.end();
}

void main();
