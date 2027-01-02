import {
  type CostingDetailInput,
  costingDetailSchema,
  type ExtraLineInput,
  type QuotationCosting,
  type QuotationDetail,
} from '@oneohm/api-contracts';
import { customers, type Database, quotationLines, quotations } from '@oneohm/database';
import {
  asUnit,
  costBuildup,
  EXTRA_KINDS,
  type ExtraKind,
  type PricedLine,
  toCostingCard,
} from '@oneohm/domain';
import { asc, eq } from 'drizzle-orm';
import { notFound } from '../../common/http/errors';
import { quotationSummaries } from '../../common/read-models/quotation-summary';
import { leadLoanOf } from '../crm/lead-interest';
import { quoteDelivery } from './quotation-delivery';
import { invertersOf } from './quotation-inverters';
import { currentStructureName, productNamesOf } from './quotation-products';
import { otherProjectAt } from './quotation-project';

type LineRow = typeof quotationLines.$inferSelect;

/** A quotation with its inputs, totals and priced lines, as the contract describes it. */
export async function loadQuotationDetail(db: Database, id: string): Promise<QuotationDetail> {
  const [summary] = await quotationSummaries(db, eq(quotations.id, id));
  const [row] = await db.select().from(quotations).where(eq(quotations.id, id)).limit(1);
  if (!summary || !row) throw notFound('That quotation');
  const [customer] = await db
    .select({ phone: customers.phoneE164 })
    .from(customers)
    .where(eq(customers.id, row.customerId))
    .limit(1);
  const lines = await db
    .select()
    .from(quotationLines)
    .where(eq(quotationLines.quotationId, id))
    .orderBy(asc(quotationLines.position));
  const inverters = await invertersOf(db, id);
  const snapshot = row.snapshot as {
    households?: number | null;
    rates?: unknown;
    stateSupportIneligible?: QuotationDetail['totals']['stateSupportIneligible'];
  };
  return {
    ...summary,
    customerPhone: customer?.phone ?? '',
    input: {
      propertyId: row.propertyId,
      leadId: row.leadId,
      subsidyCategory: row.subsidyCategory,
      households: snapshot.households ?? null,
      systemType: row.systemType,
      targetWp: row.targetWp,
      panelProductId: row.panelProductId,
      inverters,
      inverterProductId: inverters[0]?.productId ?? row.inverterProductId,
      batteryProductId: row.batteryProductId,
      batteryQuantity: row.batteryQuantity,
      structureType: row.structureType,
      floors: row.floors,
      distanceKm: row.distanceKm,
      dcCableMeters: row.dcCableMeters,
      acCableMeters: row.acCableMeters,
      costing: costingOf(row.costing),
      discountPaise: row.discountPaise,
      extras: extrasOf(lines),
    },
    totals: {
      moduleCount: row.moduleCount,
      capacityWp: row.capacityWp,
      subtotalPaise: row.subtotalPaise,
      contingencyPaise: row.contingencyPaise,
      discountPaise: row.discountPaise,
      taxPaise: row.taxPaise,
      totalPaise: row.totalPaise,
      costPaise: row.costPaise,
      marginPaise: row.marginPaise,
      subsidyPaise: row.subsidyPaise,
      subsidyIneligible:
        (row.subsidyIneligible as QuotationDetail['totals']['subsidyIneligible']) ?? null,
      effectivePaise: row.effectivePaise,
      stateSupportPaise: row.stateSupportPaise,
      stateSupportIneligible: snapshot.stateSupportIneligible ?? null,
      optionalPaise: lines
        .filter((line) => line.extraKind === 'optional')
        .reduce((sum, line) => sum + line.totalPaise, 0),
    },
    lines: lines.map(
      ({
        id: _id,
        quotationId: _q,
        position: _p,
        unitCostPaise: _c,
        productId: _product,
        giftUnitPaise: _gift,
        extraKind,
        ...line
      }) => ({ ...line, extra: asExtraKind(extraKind) }),
    ),
    delivery: row.status === 'sent' ? await quoteDelivery(db, id) : null,
    rejectionReason: row.rejectionReason,
    notes: row.notes,
    productNames: await productNamesOf(
      db,
      [row.panelProductId, row.batteryProductId, ...inverters.map((pick) => pick.productId)],
      row.snapshot,
    ),
    structureName: snapshot.rates
      ? structureNameIn(snapshot.rates, row.structureType)
      : await currentStructureName(db, row.structureType),
    costing: savedCosting(snapshot.rates, lines),
    leadLoan: await leadLoanOf(db, row.leadId),
    otherProject: await otherProjectAt(db, row),
  };
}

/** The structure kind's own name in the rates the quotation kept; null keeps built-in words. */
function structureNameIn(rates: unknown, type: string): string | null {
  if (!rates) return null;
  return toCostingCard(rates).sites[type]?.name?.trim() || null;
}

/** The detail a quotation was priced with, or null for site-type defaults. */
export function costingOf(raw: unknown): CostingDetailInput | null {
  if (raw === null || raw === undefined) return null;
  const parsed = costingDetailSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/** How a saved quotation's price was reached: its own lines against the rates it kept. */
function savedCosting(rates: unknown, lines: readonly LineRow[]): QuotationCosting | undefined {
  if (!rates) return undefined;
  const card = toCostingCard(rates);
  const priced = lines.map(
    (line) => ({ ...line, extra: asExtraKind(line.extraKind) ?? undefined }) as PricedLine,
  );
  return {
    build: costBuildup(card, priced),
    rates: card.rateLines.map(({ key, label, kind, unit }) => ({
      key,
      label,
      kind,
      unit: asUnit(unit),
    })),
    pricingMode: card.pricing.mode,
  };
}

const asExtraKind = (value: string | null): ExtraKind | null =>
  (EXTRA_KINDS as readonly string[]).includes(value ?? '') ? (value as ExtraKind) : null;

/** The hand-added lines as sales entered them, so a revision starts from them. */
function extrasOf(lines: readonly LineRow[]): ExtraLineInput[] {
  return lines.flatMap((line) => {
    const kind = asExtraKind(line.extraKind);
    if (!kind) return [];
    return [
      {
        kind,
        productId: line.productId,
        description: line.description,
        quantity: line.quantity,
        unit: asUnit(line.unit),
        unitPricePaise: line.unitPricePaise,
        unitCostPaise: line.unitCostPaise,
        reason: line.reason ?? '',
        ...(line.addToPrice ? { addToPrice: true } : {}),
      },
    ];
  });
}
