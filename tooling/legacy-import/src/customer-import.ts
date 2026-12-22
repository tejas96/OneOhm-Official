// Step 14 writers: one customer, one site + its lead, one site-less lead, one history line.
// Every row is upserted through legacy_import.id_map, so later steps can find each record.
import type pg from 'pg';
import { capitalise } from './catalog-map.js';
import {
  aadhaarValid,
  addressLine,
  bankName,
  consumerNumber,
  district,
  freeLabel,
  fullName,
  type LeadStage,
  leadSource,
  lostReasonKey,
  phase,
  seal,
  state,
  subsidyCategory,
} from './customer-map.js';
import { leadNotes } from './customer-notes.js';
import { mapped, one, phoneE164, remember, tidy } from './shared.js';

const AREA = 'customers';
export type Row = Record<string, unknown> & { id: string };
export interface Ctx {
  readonly target: pg.Client;
  readonly users: Map<string, string>;
  readonly offices: Map<string, string>;
  readonly msedcl: string;
  readonly key: string;
  readonly groups: Map<string, string>;
  /** Consumer numbers in the new app so far, as it compares them. */
  readonly numbers: Set<string>;
  /** Lending partners by lower-case name: an old bank that is listed links to it. */
  readonly partners: Map<string, string>;
  /** Owner: open leads with no old follow-up date are due on switch day (YYYY-MM-DD). */
  readonly switchDay: string;
}
const str = (value: unknown) => (typeof value === 'string' ? value : null);

/** Insert or update one row, remembered as old (table, id) → new (table, id). */
export async function upsert(
  ctx: Ctx,
  oldTable: string,
  oldId: string,
  table: string,
  values: Record<string, unknown>,
): Promise<string> {
  const cols = Object.keys(values);
  const vals = Object.values(values);
  const id = await mapped(ctx.target, oldTable, oldId, table);
  if (id) {
    const sets = cols.map((c, i) => `${c}=$${i + 2}`).join(', ');
    await ctx.target.query(`update ${table} set ${sets} where id = $1`, [id, ...vals]);
    return id;
  }
  const marks = vals.map((_, i) => `$${i + 1}`).join(',');
  const { rows } = await ctx.target.query<{ id: string }>(
    `insert into ${table} (${cols.join(', ')}) values (${marks}) returning id`,
    vals,
  );
  const newId = one(rows, `a new ${table} row`).id;
  await remember(ctx.target, AREA, oldTable, oldId, table, newId);
  return newId;
}

/**
 * The customer group by name, made when it is new. A group the import makes is written down,
 * so its undo can take it out again; a group that was there before is left as it is.
 */
export async function groupId(ctx: Ctx, name: string | null): Promise<string | null> {
  const clean = tidy(name ?? undefined);
  if (!clean) return null;
  // The app stores the capitalised name, which drops quote marks: look it up the same way.
  const stored = capitalise(clean);
  const key = stored.toLowerCase();
  const known = ctx.groups.get(key);
  if (known) return known;
  const made = await ctx.target.query<{ id: string }>(
    `insert into customer_groups (name) values ($1)
     on conflict ((lower(name))) do nothing returning id`,
    [stored],
  );
  const id =
    made.rows[0]?.id ??
    one(
      (
        await ctx.target.query<{ id: string }>(
          'select id from customer_groups where lower(name) = lower($1)',
          [stored],
        )
      ).rows,
      'the group',
    ).id;
  if (made.rows[0]) await remember(ctx.target, AREA, 'customer_groups', key, 'customer_groups', id);
  ctx.groups.set(key, id);
  return id;
}

/** The customer; returns its id and whether an Aadhaar was refused by the check. */
export async function importCustomer(ctx: Ctx, c: Row, organisation: boolean) {
  const digits = (str(c.aadhaar_number) ?? '').replace(/\D/g, '');
  const aadhaarOk = digits.length > 0 && aadhaarValid(digits);
  const id = await upsert(ctx, 'customer_profiles', c.id, 'customers', {
    kind: organisation ? 'organization' : 'individual',
    name: fullName(str(c.first_name), str(c.middle_name), str(c.last_name)),
    phone_e164: phoneE164(str(c.phone)),
    email: tidy(str(c.email) ?? undefined)?.toLowerCase() ?? null,
    created_by_user_id: ctx.users.get(String(c.created_by)) ?? null,
    aadhaar_enc: aadhaarOk ? seal(digits, ctx.key) : null,
    aadhaar_last4: aadhaarOk ? digits.slice(-4) : null,
    group_id: await groupId(ctx, str(c.group_name) ?? str(c.group_code)),
    created_at: c.created_at,
  });
  const alt = phoneE164(str(c.alternate_phone));
  if (alt) {
    await upsert(ctx, 'customer_profiles:alternate', c.id, 'customer_contacts', {
      customer_id: id,
      name: `${fullName(str(c.first_name), str(c.last_name))} (other number)`,
      phone_e164: alt,
      relation: 'Other number',
    });
  }
  return { id, aadhaarRefused: digits.length > 0 && !aadhaarOk };
}

/** The lead owner: the person assigned, else whoever created it (owner's rule). */
export const ownerOf = (ctx: Ctx, c: Row) =>
  ctx.users.get(String(c.assignee_id)) ?? ctx.users.get(String(c.created_by)) ?? null;

export interface LeadFacts {
  readonly stage: LeadStage;
  readonly wonAt: unknown;
  readonly next: { on: string; note: string } | null;
}

/** The site; returns its id and whether its district was guessed from the city. */
export async function importSite(ctx: Ctx, customerId: string, s: Row, taken: Set<string>) {
  const city = capitalise(tidy(str(s.city) ?? undefined) ?? 'Not recorded');
  const dist = district(str(s.pincode), city);
  const gps = (s.gps_coordinates ?? {}) as {
    latitude?: number;
    longitude?: number;
    accuracy?: number;
  };
  const office = s.discom_id ? ctx.offices.get(String(s.discom_id)) : undefined;
  const pin = str(s.pincode)?.trim() ?? '';
  const load = Number(s.sanctioned_load);
  // The new app keeps each consumer number once; the lead's notes keep a second one.
  const { number } = consumerNumber(str(s.consumer_number));
  s.number_taken = number !== null && ctx.numbers.has(number);
  if (number) ctx.numbers.add(number);
  const id = await upsert(ctx, 'customer_properties', s.id, 'properties', {
    customer_id: customerId,
    label: freeLabel(capitalise(tidy(str(s.property_name) ?? undefined) ?? 'Home'), taken),
    address_line: addressLine(tidy(str(s.address) ?? undefined) ?? null, city),
    city,
    district: dist.name,
    state: state(str(s.state)),
    pincode: /^[1-9]\d{5}$/.test(pin) ? pin : null,
    latitude: gps.latitude ?? null,
    longitude: gps.longitude ?? null,
    location_source: gps.latitude ? 'gps' : null,
    location_accuracy_m: gps.accuracy ? Math.round(gps.accuracy) : null,
    subsidy_category: subsidyCategory(str(s.property_type)),
    discom_id: office ? ctx.msedcl : null,
    discom_office_id: office ?? null,
    consumer_number: s.number_taken ? null : number,
    meter_holder_name: tidy(str(s.consumer_name) ?? undefined) ?? null,
    sanctioned_load_w: load > 0 ? Math.round(load * 1000) : null,
    phase: phase(str(s.connection_type)),
    created_at: s.created_at,
  });
  return { id, districtGuessed: dist.guessed };
}

/** A listed bank links to its lending partner; any other stays as the typed name. */
function loanBank(ctx: Ctx, name: string | null) {
  const partner = name ? ctx.partners.get(name.toLowerCase()) : undefined;
  return { loan_bank_partner_id: partner ?? null, loan_bank_name: partner ? null : name };
}

/** The lead for a site (or, with `site` null, for a customer that has no site yet). */
export async function importLead(
  ctx: Ctx,
  c: Row,
  site: Row | null,
  ids: { customerId: string; propertyId: string | null },
  facts: LeadFacts,
) {
  const open = facts.stage !== 'won' && facts.stage !== 'lost';
  const lost = facts.stage === 'lost';
  return upsert(
    ctx,
    site ? 'customer_properties' : 'customer_profiles',
    site?.id ?? c.id,
    'leads',
    {
      customer_id: ids.customerId,
      property_id: ids.propertyId,
      name: fullName(str(c.first_name), str(c.middle_name), str(c.last_name)),
      phone_e164: phoneE164(str(c.phone)),
      email: tidy(str(c.email) ?? undefined)?.toLowerCase() ?? null,
      city: capitalise(tidy(str(site?.city ?? c.city) ?? undefined) ?? 'Not recorded'),
      source: leadSource(str(c.lead_source)),
      stage: facts.stage,
      owner_user_id: ownerOf(ctx, c),
      subsidy_category: subsidyCategory(str(site?.property_type)),
      next_action_on: open ? (facts.next?.on ?? ctx.switchDay) : null,
      next_action_note: open ? (facts.next?.note ?? 'Follow up — no date in the old app') : null,
      lost_reason: lost
        ? (tidy(str(site?.lost_reason) ?? undefined) ?? 'Lost in the old app')
        : null,
      lost_reason_key: lost ? lostReasonKey(str(site?.loss_reason)) : null,
      notes: leadNotes(c, site),
      won_at: facts.stage === 'won' ? facts.wonAt : null,
      temperature: str(site?.lead_temperature),
      wants_loan: site?.wants_loan === true,
      ...loanBank(ctx, bankName(str(site?.financing_bank))),
      created_at: site?.created_at ?? c.created_at,
    },
  );
}
