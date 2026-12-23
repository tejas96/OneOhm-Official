// Step 16 report facts: what the new app sets when a project is made (project-setup.ts
// initialFacts + productSpecFacts), then the old app's own values over them (owner Q14).
import { isSecretFact, shownFact } from '@oneohm/domain';
import type pg from 'pg';
import { seal } from './customer-map.js';
import { oldFacts } from './project-notes.js';
import type { Row } from './project-steps.js';
import { one } from './shared.js';

/** Facts the new app sets at creation, then the old app's own values over them. */
export async function writeFacts(
  target: pg.Client,
  projectId: string,
  q: Row,
  start: string,
  old: unknown,
  key: string,
) {
  const { rows } = await target.query<Row>(
    `select c.name, c.phone_e164, c.email, pr.address_line, pr.city, pr.district, pr.state,
       pr.consumer_number, pr.sanctioned_load_w, pp.brand, pp.name pname, pp.model_number,
       pp.wattage_wp, pp.efficiency_bp, pp.warranty_years, pp.performance_warranty_years,
       (select string_agg(case when ip.brand = 'Starter catalog' then '' else ip.brand || ' ' end
          || ip.name || case when qi.quantity > 1 then ' × ' || qi.quantity else '' end, ', '
          order by qi.position) from quotation_inverters qi join products ip on ip.id = qi.product_id
          where qi.quotation_id = q.id) inverter_make,
       (select sum(coalesce(ip.rated_w,0) * qi.quantity) from quotation_inverters qi
          join products ip on ip.id = qi.product_id where qi.quotation_id = q.id) inverter_w
     from quotations q join customers c on c.id = q.customer_id
       join properties pr on pr.id = q.property_id join products pp on pp.id = q.panel_product_id
     where q.id = $1`,
    [q.id],
  );
  const r = one(rows, 'the quotation parts');
  const kw = String(Number(q.capacity_wp) / 1000);
  const warranty = [
    r.warranty_years ? `${r.warranty_years} years product` : '',
    r.performance_warranty_years ? `${r.performance_warranty_years} years performance` : '',
  ].filter(Boolean);
  const base: Record<string, string> = {
    consumer_name: String(r.name),
    consumer_phone: String(r.phone_e164),
    consumer_email: String(r.email ?? ''),
    site_address: `${r.address_line}, ${r.city}`,
    site_city: String(r.district ?? ''),
    site_state: String(r.state ?? ''),
    installed_capacity_kw: kw,
    module_count: String(q.module_count ?? ''),
    module_wattage: String(r.wattage_wp ?? ''),
    module_total_kw: kw,
    module_make: `${r.brand === 'Starter catalog' ? '' : `${r.brand} `}${r.pname}`,
    module_model_number: String(r.model_number ?? '').trim(),
    module_efficiency: r.efficiency_bp ? String(Number(r.efficiency_bp) / 100) : '',
    module_warranty: warranty.join(', '),
    inverter_make: String(r.inverter_make ?? ''),
    inverter_make_model: String(r.inverter_make ?? ''),
    inverter_total_kw: String(Number(r.inverter_w ?? 0) / 1000),
    system_cost: String(q.total_paise),
    project_onboarded_date: start,
    consumer_number: String(r.consumer_number ?? ''),
    sanctioned_capacity_kw: r.sanctioned_load_w ? String(Number(r.sanctioned_load_w) / 1000) : '',
  };
  const all = { ...base, ...oldFacts(old) };
  for (const [name, value] of Object.entries(all))
    if (value !== '')
      await target.query(
        'insert into project_facts (project_id, key, value, value_enc) values ($1,$2,$3,$4)',
        [projectId, name, ...factColumns(name, value, key)],
      );
}

/** An Aadhaar number is locked, as the app does: only its last four digits stay readable. */
export const factColumns = (name: string, value: string, key: string): [string, string | null] => [
  shownFact(name, value),
  isSecretFact(name) ? seal(value, key) : null,
];
