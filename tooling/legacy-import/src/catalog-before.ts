// What Step 13 changes or removes instead of adding: the starter products, the rate card and the
// store. They are copied before the import, so undo can put them back exactly.
import type pg from 'pg';

const COPIES = {
  products: "select * from products where brand = 'Starter catalog'",
  rate_cards: 'select * from rate_cards',
  stock_locations: 'select * from stock_locations',
} as const;

/** Call inside the import's transaction, before the first change. */
export async function saveBefore(target: pg.Client): Promise<void> {
  for (const [table, sql] of Object.entries(COPIES)) {
    await target.query(`create table legacy_import.before_catalog_${table} as ${sql}`);
  }
}

/** Call inside the undo's transaction, after the imported rows are gone. */
export async function restoreBefore(target: pg.Client): Promise<void> {
  const before = (table: keyof typeof COPIES) => `legacy_import.before_catalog_${table}`;
  // A starter that a quotation used was only archived, so it can still be there.
  await target.query(
    `update products p set active = b.active, updated_at = b.updated_at
       from ${before('products')} b where p.id = b.id`,
  );
  await target.query(
    `insert into products select b.* from ${before('products')} b
      where not exists (select 1 from products p where p.id = b.id)`,
  );
  await target.query(
    `update rate_cards r set rates = b.rates, updated_at = b.updated_at
       from ${before('rate_cards')} b where r.id = b.id`,
  );
  await target.query(
    `update stock_locations s set name = b.name, address = b.address, contact_name = b.contact_name,
       contact_phone_e164 = b.contact_phone_e164, contact_email = b.contact_email
       from ${before('stock_locations')} b where s.id = b.id`,
  );
  for (const table of Object.keys(COPIES)) {
    await target.query(`drop table legacy_import.before_catalog_${table}`);
  }
}
