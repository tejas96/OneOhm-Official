// Step 13 parts beside products: structure kinds (rate card), vendors and the contractor,
// MSEDCL offices and the store. Owner decisions: docs/migration/specs/catalog-decisions.md.
import type pg from 'pg';
import { capitalise, type OldProduct, structureKey, structurePerKwPaise } from './catalog-map.js';
import { type Ledger, mapped, one, phoneE164, remember, tidy } from './shared.js';

const AREA = 'catalog';
const BUILT_IN = ['rcc_elevated', 'tin_shed', 'aluminium_rail', 'ground_mount', 'custom'];
type Row = Record<string, unknown> & { id: string };
const text = (value: unknown) => tidy(typeof value === 'string' ? value : undefined) ?? null;
const joinAddress = (...parts: unknown[]) =>
  parts
    .map(text)
    .flatMap((part) => (part ? [capitalise(part)] : []))
    .join(', ') || null;

async function insertId(target: pg.Client, sql: string, values: unknown[]): Promise<string> {
  const { rows } = await target.query<{ id: string }>(sql, values);
  return one(rows, 'the new id').id;
}

/** Owner: all 7 old kinds kept; the two that match built-in kinds update those. */
export async function importStructures(target: pg.Client, rows: OldProduct[], ledger: Ledger) {
  const { rows: cards } = await target.query<{
    id: string;
    rates: { sites: Record<string, Record<string, unknown>> };
  }>('select id, rates from rate_cards order by updated_at desc limit 1');
  const card = one(cards, 'the rate card');
  const sites = card.rates.sites;
  for (const p of rows) {
    const key = structureKey(p.spec);
    const perKw = { pricePaise: structurePerKwPaise(p), costPaise: 0 };
    const base = sites[key] ?? sites[/sheet/.test(key) ? 'tin_shed' : 'rcc_elevated'];
    if (!base) throw new Error(`No setup to copy for structure kind ${key}.`);
    sites[key] = BUILT_IN.includes(key)
      ? { ...base, perKw }
      : {
          ...structuredClone(base),
          name: tidy(p.name),
          label: tidy(p.name),
          perKw,
          archived: p.status !== 'active',
        };
    ledger.note('products', p.id, 'moved', `structure → rate card kind ${key}`);
  }
  await target.query('update rate_cards set rates = $2, updated_at = now() where id = $1', [
    card.id,
    card.rates,
  ]);
}

/** A vendor's values, in the column order the statements below use. */
function vendorValues(v: Row) {
  const notes = [
    v.code ? `Old code: ${v.code}` : null,
    v.payment_terms ? `Old payment terms: ${v.payment_terms}` : null,
    v.alternate_phone ? `Other phone: ${v.alternate_phone}` : null,
    text(v.notes),
  ].filter(Boolean);
  return [
    text(v.name),
    text(v.gstin)?.toUpperCase() ?? null,
    text(v.pan)?.toUpperCase() ?? null,
    text(v.contact_person),
    phoneE164(text(v.phone)) ?? null,
    text(v.email)?.toLowerCase() ?? null,
    joinAddress(v.address, v.city, v.state, v.pincode),
    v.credit_days === null || v.credit_days === undefined ? null : Number(v.credit_days),
    notes.join('\n') || null,
    v.status === 'active',
  ];
}

const INSERT_VENDOR = `insert into vendors (name, gstin, pan, contact_name, phone_e164, email, address,
  payment_terms_days, notes, active) values ($1,$2,$3,$4,$5,$6,$7,coalesce($8,30),$9,$10) returning id`;
// Kinds of work stay empty: the owner picks them in Contractors (crew tasks need them).
const INSERT_CONTRACTOR = `insert into contractors (name, kind, gstin, pan, contact_name, phone_e164, email,
  address, payment_terms_days, notes, active, skills, service_areas)
  values ($1,'company',$2,$3,$4,$5,$6,$7,coalesce($8,30),$9,$10,'{}','{}') returning id`;
const update = (table: string) => `update ${table} set name=$2, gstin=$3, pan=$4, contact_name=$5,
  phone_e164=$6, email=$7, address=$8, payment_terms_days=coalesce($9, payment_terms_days),
  notes=$10, active=$11, updated_at=now() where id=$1`;

/** Suppliers → vendors (old code kept in notes); the contractor-type one → Contractors. */
export async function importVendors(target: pg.Client, rows: Row[], ledger: Ledger) {
  for (const v of rows) {
    const contractor = v.vendor_type === 'contractor';
    const table = contractor ? 'contractors' : 'vendors';
    const values = vendorValues(v);
    let id = await mapped(target, 'vendors', v.id, table);
    if (id) {
      await target.query(update(table), [id, ...values]);
    } else {
      id = await insertId(target, contractor ? INSERT_CONTRACTOR : INSERT_VENDOR, values);
      await remember(target, AREA, 'vendors', v.id, table, id);
    }
    const reason = contractor ? 'contractor (pick kinds of work in the app)' : 'vendor';
    ledger.note('vendors', v.id, 'moved', reason, id);
  }
}

/** The 10 MSEDCL division offices. The one old mobile goes to the division in-charge. */
export async function importOffices(target: pg.Client, rows: Row[], ledger: Ledger) {
  const { rows: found } = await target.query<{ id: string }>(
    "select id from discoms where code = 'MSEDCL'",
  );
  const msedcl = one(found, 'MSEDCL in the DISCOM list').id;
  const name = (value: unknown) => {
    const t = text(value);
    return t ? capitalise(t) : null;
  };
  for (const o of rows) {
    const values = [
      msedcl,
      name(o.circle_name),
      name(o.division_name),
      name(o.circle_incharge_name),
      name(o.division_incharge_name),
      phoneE164(text(o.mobile_no)) ?? null,
      text(o.office_address),
      o.is_active === true,
    ];
    let id = await mapped(target, 'discoms', o.id, 'discom_offices');
    if (id) {
      await target.query(
        `update discom_offices set discom_id=$2, circle=$3, division=$4, circle_incharge_name=$5,
           division_incharge_name=$6, division_incharge_phone_e164=$7, address=$8, active=$9,
           updated_at=now() where id=$1`,
        [id, ...values],
      );
    } else {
      id = await insertId(
        target,
        `insert into discom_offices (discom_id, circle, division, circle_incharge_name,
           division_incharge_name, division_incharge_phone_e164, address, active)
         values ($1,$2,$3,$4,$5,$6,$7,$8) returning id`,
        values,
      );
      await remember(target, AREA, 'discoms', o.id, 'discom_offices', id);
    }
    ledger.note('discoms', o.id, 'moved', 'MSEDCL office', id);
  }
}

/** One old warehouse onto the one new store (MAIN): name, address and the contact. */
export async function importStore(target: pg.Client, rows: Row[], ledger: Ledger) {
  const { rows: found } = await target.query<{ id: string }>(
    "select id from stock_locations where code = 'MAIN'",
  );
  const main = one(found, 'the MAIN store').id;
  for (const w of rows) {
    await target.query(
      `update stock_locations set name=$2, address=$3, contact_name=$4, contact_phone_e164=$5,
         contact_email=$6 where id=$1`,
      [
        main,
        text(w.name),
        joinAddress(w.address, w.city, w.state, w.pincode),
        text(w.contact_person),
        phoneE164(text(w.phone)) ?? null,
        text(w.email)?.toLowerCase() ?? null,
      ],
    );
    await remember(target, AREA, 'warehouses', w.id, 'stock_locations', main);
    ledger.note('warehouses', w.id, 'moved', 'the MAIN store', main);
  }
}
