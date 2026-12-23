// Reading old products and writing them as new ones: shared by the catalog step and by the later
// step that adds products the old app got after it.
import type pg from 'pg';
import { type OldProduct, productRow } from './catalog-map.js';
import { type Ledger, mapped, one, remember } from './shared.js';

/** productRow key → products column (wattageWp → wattage_wp). */
const column = (key: string) => key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
export const isStructure = (p: OldProduct) => p.type_code === 'mounting_structure';

/** Every old product. The price is the active row with the latest start. */
export async function readProducts(old: pg.Client): Promise<OldProduct[]> {
  const { rows } = await old.query<OldProduct>(`
    select p.id, p.name, p.code, p.description, p.model_number, p.unit_of_measure, p.product_warranty_years,
           p.performance_warranty_years, p.status, t.code as type_code, b.name as brand, p.specifications as spec,
           pp.id as price_id, pp.unit_price::text as price, pp.gst_rate::text as gst,
           pp.cost_multiplier::text as multiplier
    from products p join product_types t on t.id = p.product_type_id join brands b on b.id = p.brand_id
    left join lateral (select * from product_prices x where x.product_id = p.id and x.is_active
                       order by x.effective_from desc limit 1) pp on true
    order by p.code`);
  return rows;
}

/** One priced panel or inverter → one new product, remembered under `area`. */
export async function importProduct(
  target: pg.Client,
  area: string,
  p: OldProduct,
  ledger: Ledger,
) {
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
    await remember(target, area, 'products', p.id, 'products', id);
  }
  const reason = row.active ? row.category : `${row.category} (off new quotations)`;
  ledger.note('products', p.id, 'moved', reason, id);
}
