// Step 15a — products the old app got after the catalog step, so old quotes that use them can
// move. Only adds: a product imported earlier is never changed. Run right before 04-quotations.
//   NEW_DATABASE_URL=… pnpm --filter @oneohm/legacy-import exec tsx src/03c-new-products.ts [--undo]
import type pg from 'pg';
import { importProduct, isStructure, readProducts } from './catalog-products.js';
import { claimRun, releaseRun } from './guard.js';
import { commitIfComplete, connect, ensureShared, Ledger } from './shared.js';

const AREA = 'new_products';

async function main(): Promise<void> {
  const { old, target } = connect();
  await old.connect();
  await target.connect();
  try {
    await ensureShared(target);
    await target.query('begin');
    try {
      if (process.argv.includes('--undo')) await undo(target);
      else await importNew(old, target);
    } catch (e) {
      await target.query('rollback');
      throw e;
    }
  } finally {
    await old.end();
    await target.end();
  }
}

async function importNew(old: pg.Client, target: pg.Client) {
  await claimRun(target, AREA);
  const known = await target.query<{ old_id: string }>(
    "select old_id from legacy_import.id_map where old_table = 'products' and new_table = 'products'",
  );
  const have = new Set(known.rows.map((r) => r.old_id));
  if (have.size === 0) throw new Error('Import the catalog first (02-catalog.ts).');
  const products = await readProducts(old);
  const ledger = new Ledger(AREA, { products: products.length });
  for (const p of products) {
    if (have.has(p.id)) ledger.note('products', p.id, 'skipped', 'imported with the catalog');
    else if (isStructure(p))
      ledger.note('products', p.id, 'skipped', 'structure (kept on the rate card)');
    else if (p.price === null)
      ledger.note('products', p.id, 'skipped', `no price in the old app: ${p.code}`);
    else {
      await importProduct(target, AREA, p, ledger);
      process.stdout.write(`New: ${p.code} — ${p.name}\n`);
    }
  }
  await commitIfComplete(target, ledger);
}

async function undo(target: pg.Client) {
  await releaseRun(target, AREA);
  await target.query(
    `delete from products where id in
       (select new_id from legacy_import.id_map where area = $1 and new_table = 'products')`,
    [AREA],
  );
  await target.query('delete from legacy_import.id_map where area = $1', [AREA]);
  await target.query('commit');
  process.stdout.write('Undo: removed the products this step added.\n');
}

void main();
