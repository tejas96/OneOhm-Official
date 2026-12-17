// Step 15 writer: one old quote (its latest version) → one quotation with its lines and
// inverters. The quotation is upserted through legacy_import.id_map; its lines and inverters
// are replaced on every run, so the script can run again safely.
import type pg from 'pg';
import { hasItems, type Line, linesOf, moneyOf, num } from './quote-lines.js';
import {
  categoryOf,
  ineligible,
  moduleCount,
  notesFor,
  type Product,
  pickInverter,
  pickPanel,
  type Row,
  structureKey,
} from './quote-map.js';
import { mapped, one, remember, rupeesToPaise } from './shared.js';

export const AREA = 'quotations';
type Json = Record<string, unknown>;

export interface QuoteCtx {
  readonly target: pg.Client;
  readonly customers: Map<string, string>;
  readonly properties: Map<string, string>;
  readonly leads: Map<string, string>;
  readonly users: Map<string, string>;
  /** Old product id → new product id (Step 13). */
  readonly products: Map<string, string>;
  readonly catalog: readonly Product[];
  readonly kinds: ReadonlySet<string>;
  /** The panel (DCR / non-DCR) and inverter most used on old quotes, as new ids. */
  readonly popular: { readonly dcr: string; readonly nonDcr: string };
  /** How often each new product id appears on old item lists. */
  readonly uses: ReadonlyMap<string, number>;
}

export interface Written {
  readonly id: string;
  readonly guessed: boolean;
  readonly itemList: boolean;
}

/** Writes one quote; throws with a plain reason when a link is missing. */
export async function writeQuote(
  ctx: QuoteCtx,
  quote: Row,
  version: Row,
  versions: readonly Row[],
): Promise<Written> {
  const snapshot = (version.quote_snapshot ?? {}) as Json;
  const customerId = ctx.customers.get(String(quote.customer_id));
  const propertyId = ctx.properties.get(String(quote.property_id));
  if (!customerId || !propertyId) throw new Error('customer or site not imported in Step 14');
  const money = moneyOf(version.final_price, snapshot);
  const lines = linesOf(snapshot, money);
  const itemList = hasItems(snapshot);
  const picked = pickProducts(ctx, snapshot, lines, itemList);
  const totalWp = num(version.total_wattage_wp);
  const category = categoryOf(version.project_type);
  const subsidy = money.total - rupeesToPaise(String(version.effective_price));
  const cost = lines.reduce((n, l) => n + l.costPaise, 0);
  const values = {
    number: quote.quote_number,
    revision: num(version.version_number) || 1,
    lead_id: ctx.leads.get(String(quote.property_id)) ?? null,
    customer_id: customerId,
    property_id: propertyId,
    status: quote.status,
    subsidy_category: category,
    system_type: 'on_grid',
    target_wp: totalWp,
    capacity_wp: totalWp,
    module_count: moduleCount(
      snapshot,
      totalWp,
      ctx.catalog.find((p) => p.id === picked.panel),
    ),
    panel_product_id: picked.panel,
    inverter_product_id: picked.inverters[0]?.id,
    structure_type: structureKey(snapshot, ctx.kinds),
    floors: Math.max(1, num((snapshot.inputs as Json | undefined)?.floorNumber)),
    distance_km: Math.round(num((snapshot.inputs as Json | undefined)?.distanceKm)),
    contingency_bp: 0,
    tolerance_bp: 0,
    discount_paise: money.discount,
    subtotal_paise: money.subtotal,
    contingency_paise: 0,
    tax_paise: money.tax,
    total_paise: money.total,
    cost_paise: cost,
    margin_paise: money.subtotal - money.discount - cost,
    subsidy_paise: subsidy,
    subsidy_ineligible: ineligible(category, snapshot, subsidy),
    effective_paise: money.total - subsidy,
    snapshot: JSON.stringify({
      legacy: {
        source: 'old app',
        quoteId: quote.id,
        versionId: version.id,
        versionNumber: version.version_number,
        paymentMilestones: version.payment_milestones,
        completionWeeks: version.project_completion_weeks,
        quoteSnapshot: snapshot,
      },
    }),
    valid_until: quote.valid_until,
    sent_at: version.created_at,
    accepted_at: quote.accepted_at ?? null,
    created_by_user_id: ctx.users.get(String(quote.created_by)) ?? null,
    notes: notesFor(quote, versions, itemList),
    created_at: version.created_at,
    updated_at: quote.updated_at,
  };
  const id = await upsertQuotation(ctx, quote.id, values);
  await replaceChildren(ctx, id, lines, picked.inverters);
  return { id, guessed: picked.guessed, itemList };
}

function pickProducts(ctx: QuoteCtx, snapshot: Json, lines: readonly Line[], itemList: boolean) {
  if (itemList) {
    const newId = (old: string | null) => {
      const id = old ? ctx.products.get(old) : undefined;
      if (!id) throw new Error(`product ${old ?? '(none)'} not imported in Step 13`);
      return id;
    };
    const panel = lines.find((l) => l.category === 'panel');
    const counts = new Map<string, number>();
    for (const l of lines.filter((x) => x.category === 'inverter')) {
      const id = newId(l.oldProductId);
      counts.set(id, (counts.get(id) ?? 0) + l.quantity);
    }
    const inverters = [...counts].map(([id, quantity]) => ({ id, quantity }));
    if (!panel || inverters.length === 0) throw new Error('item list has no panel or inverter');
    return { panel: newId(panel.oldProductId), inverters, guessed: false };
  }
  const dcr = (snapshot.inputs as Json | undefined)?.dcrPreference !== 'non_dcr_only';
  const panel = pickPanel(ctx.catalog, dcr ? ctx.popular.dcr : ctx.popular.nonDcr, snapshot);
  const inverter = pickInverter(ctx.catalog, ctx.uses, snapshot);
  return {
    panel: panel.id,
    inverters: [{ id: inverter.id, quantity: 1 }],
    guessed: panel.guessed || inverter.guessed,
  };
}

async function upsertQuotation(ctx: QuoteCtx, oldId: string, values: Record<string, unknown>) {
  const cols = Object.keys(values);
  const vals = Object.values(values);
  const existing = await mapped(ctx.target, 'quotes', oldId, 'quotations');
  if (existing) {
    const sets = cols.map((c, i) => `${c}=$${i + 2}`).join(', ');
    await ctx.target.query(`update quotations set ${sets} where id = $1`, [existing, ...vals]);
    return existing;
  }
  const marks = vals.map((_, i) => `$${i + 1}`).join(',');
  const { rows } = await ctx.target.query<{ id: string }>(
    `insert into quotations (${cols.join(', ')}) values (${marks}) returning id`,
    vals,
  );
  const id = one(rows, 'a new quotation').id;
  await remember(ctx.target, AREA, 'quotes', oldId, 'quotations', id);
  return id;
}

async function replaceChildren(
  ctx: QuoteCtx,
  id: string,
  lines: readonly Line[],
  inverters: readonly { id: string; quantity: number }[],
) {
  await ctx.target.query('delete from quotation_lines where quotation_id = $1', [id]);
  await ctx.target.query('delete from quotation_inverters where quotation_id = $1', [id]);
  for (const l of lines)
    await ctx.target.query(
      `insert into quotation_lines (quotation_id, position, key, description, category, quantity,
         unit, unit_price_paise, unit_cost_paise, tax_rate_bp, basis, amount_paise,
         contingency_paise, discount_paise, tax_paise, total_paise, cost_paise, product_id)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'catalog',$11,0,$12,$13,$14,$15,$16)`,
      [
        id,
        l.position,
        l.key,
        l.description,
        l.category,
        l.quantity,
        l.unit,
        l.unitPricePaise,
        l.unitCostPaise,
        l.taxRateBp,
        l.amountPaise,
        l.discountPaise,
        l.taxPaise,
        l.totalPaise,
        l.costPaise,
        l.oldProductId ? (ctx.products.get(l.oldProductId) ?? null) : null,
      ],
    );
  for (const [position, inv] of inverters.entries())
    await ctx.target.query(
      'insert into quotation_inverters (quotation_id, position, product_id, quantity) values ($1,$2,$3,$4)',
      [id, position, inv.id, inv.quantity],
    );
}
