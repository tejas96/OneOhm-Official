import { Inject, Injectable } from '@nestjs/common';
import type {
  QuotationDetail,
  QuotationInput,
  QuotationPreview,
  QuotationPreviewInput,
} from '@oneohm/api-contracts';
import { products, subsidyRules } from '@oneohm/database';
import {
  atAcceptedPrice,
  type InverterPick,
  type PanelProduct,
  type PricedProduct,
  panelArray,
  type RateCard,
  ruleInForce,
  type StateTopUpRule,
  type SubsidyRule,
  targetWpWith,
  withSizeMargin,
  zeroCostLines,
} from '@oneohm/domain';
import { todayIn } from '@oneohm/shared';
import { and, eq, inArray } from 'drizzle-orm';
import { invalid } from '../../common/http/errors';
import { DATABASE, type Database, ENVIRONMENT } from '../../config/core.module';
import type { Environment } from '../../config/environment';
import { CatalogService } from '../catalog/catalog.service';
import { CustomersService } from '../crm/customers.service';
import { type AcceptedPricing, acceptedPricing, savedFor } from './accepted-pricing';
import { discountLimitPaise } from './discount-limit';
import { resolveExtras } from './quotation-extras';
import { requiredInverterPicks } from './quotation-inverters';
import { costingView, type QuotedLine, quoteTotals, shownLines } from './quotation-totals';
import { assertCostsKnown, assertPriceable, assertQuotable } from './quote-checks';
import { asQuoted, productTitle, type QuotedProduct, quotedProduct } from './quoted-products';
import { type SiteFacts, siteFactsWithoutProperty } from './site-facts';
import { stateRuleToday } from './state-support-line';
import { subsidyTakenBy } from './subsidy-claim';
import { type SurveyRepricing, surveyRepricing } from './survey-repricing';

type ProductRow = typeof products.$inferSelect;

export interface PricedQuotation {
  readonly preview: QuotationPreview;
  readonly lines: readonly QuotedLine[];
  readonly rates: RateCard;
  readonly rule: SubsidyRule | null;
  readonly stateRule: StateTopUpRule | null;
  /** The inverters priced, one row per model, in the order picked. */
  readonly inverters: readonly InverterPick[];
  /** The panel, inverters and battery as priced, kept with the quotation. */
  readonly products: readonly QuotedProduct[];
}

export interface PriceOptions {
  /** Re-price with an accepted quotation's own rates, product prices and subsidy rule. */
  readonly against?: AcceptedPricing | undefined;
  /** A quote about to be saved as new: an archived structure kind is refused. */
  readonly newQuote?: boolean | undefined;
}

const asPriced = (row: ProductRow): PricedProduct => ({
  id: row.id,
  name: productTitle(row),
  unit: row.unit,
  pricePaise: row.pricePaise,
  costPaise: row.costPaise,
  taxRateBp: row.taxRateBp,
});

const asPanel = (row: ProductRow): PanelProduct => ({
  ...asPriced(row),
  wattageWp: row.wattageWp ?? 0,
  dcr: row.dcr,
});

/** The one place quotation money is calculated (PRD 3.9: no duplicate pricing logic). */
@Injectable()
export class QuotationPricingService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(ENVIRONMENT) private readonly env: Environment,
    private readonly catalog: CatalogService,
    private readonly customers: CustomersService,
  ) {}

  async price(input: QuotationPreviewInput, options: PriceOptions = {}): Promise<PricedQuotation> {
    const against = options.against;
    const site = await this.siteFacts(input, !against);
    const panel = await this.product(input.panelProductId, 'panel', 'panelProductId', against);
    const picks = requiredInverterPicks(input);
    const inverterProducts = await Promise.all(
      picks.map((pick, index) =>
        this.product(pick.productId, 'inverter', `inverters.${index}.productId`, against),
      ),
    );
    const battery = input.batteryProductId
      ? await this.product(input.batteryProductId, 'battery', 'batteryProductId', against)
      : undefined;
    // One margin for the whole quotation, picked by its real size and saved with it.
    const card = against?.rates ?? (await this.catalog.pricedRateCard());
    const ratesWith = (row: ProductRow, targetWp = input.targetWp) =>
      withSizeMargin(card, panelArray(targetWp, row.wattageWp ?? 0).capacityWp);
    const rates = ratesWith(panel);
    assertPriceable(rates, input, options.newQuote === true);
    const rule = against ? against.rule : await this.ruleToday(input);
    const stateRule = against ? against.stateRule : await stateRuleToday(this.db, site);
    const extras = resolveExtras(input.extras ?? [], {
      rates,
      products: await this.extraProducts(input, !against),
      saved: against?.lines,
    });
    const parts = {
      input,
      site,
      inverters: inverterProducts.map((row, index) => ({
        product: atAcceptedPrice(asPriced(row), savedFor(against, 'inverter', row.id), 'inverter'),
        quantity: picks[index]?.quantity ?? 1,
      })),
      battery: battery
        ? atAcceptedPrice(asPriced(battery), savedFor(against, 'battery', battery.id), 'battery')
        : undefined,
      extras,
      rule,
      stateRule,
    };
    const totalsFor = (panelRow: ProductRow, discountPaise: number, targetWp = input.targetWp) =>
      quoteTotals(
        {
          ...parts,
          input: { ...input, targetWp },
          // Panels of another wattage can make a size that sells at another margin.
          rates: ratesWith(panelRow, targetWp),
          panel: atAcceptedPrice(
            asPanel(panelRow),
            savedFor(against, 'panel', panelRow.id),
            'panel',
          ),
        },
        discountPaise,
      );

    const chosen = totalsFor(panel, input.discountPaise);
    if (!against) assertCostsKnown(rates, chosen.lines);
    const undiscounted = totalsFor(panel, 0);
    // DCR against non-DCR is a subsidy question: with no subsidy (a business) it only
    // confuses (QA F49).
    const subsidised = rule !== null || stateRule !== null;
    const alternative = against || !subsidised ? null : await this.alternativePanel(panel);
    const priced = alternative
      ? totalsFor(alternative, input.discountPaise, targetWpWith(input, alternative))
      : null;
    // A panel with no cost has no fair price to compare under cost plus margin.
    const other = priced && zeroCostLines(rates, priced.lines).length === 0 ? priced : null;
    const comparison = other
      ? panel.dcr
        ? { dcr: chosen.totals, nonDcr: other.totals }
        : { dcr: other.totals, nonDcr: chosen.totals }
      : null;
    const limit = discountLimitPaise(
      undiscounted.totals,
      rates.discountApprovalBp ?? this.env.DISCOUNT_APPROVAL_BP,
    );
    return {
      preview: {
        totals: chosen.totals,
        lines: shownLines(chosen.lines),
        comparison,
        // A downward adjustment counts like a discount (PRD 3.9 approval rules).
        discountNeedsApproval: chosen.reductionPaise > limit,
        costing: costingView(rates, chosen),
      },
      lines: chosen.lines,
      rates,
      rule,
      stateRule,
      inverters: picks,
      products: [panel, ...inverterProducts, ...(battery ? [battery] : [])].map(quotedProduct),
    };
  }

  /** A survey revision of an accepted quotation, priced as that quotation was. */
  async priceAgainst(input: QuotationInput, acceptedId: string): Promise<PricedQuotation> {
    return this.price(input, { against: await acceptedPricing(this.db, acceptedId) });
  }

  /**
   * After the survey (PRD 3.5): the accepted quotation re-priced with only what was
   * measured, and whether the shadow-free area holds the quoted size.
   */
  async priceAfterSurvey(
    accepted: QuotationDetail,
    input: QuotationInput,
    projectId: string,
  ): Promise<SurveyRepricing> {
    const priced = await this.priceAgainst(input, accepted.id);
    return surveyRepricing(this.db, this.catalog, { priced, input, projectId });
  }

  private async ruleToday(input: QuotationPreviewInput): Promise<SubsidyRule | null> {
    const rules = (await this.db.select().from(subsidyRules)) as unknown as SubsidyRule[];
    return ruleInForce(rules, input.subsidyCategory, todayIn());
  }

  /** The site facts the subsidy depends on: the property's, else what the preview says. */
  private async siteFacts(input: QuotationPreviewInput, fresh: boolean): Promise<SiteFacts> {
    if (!input.propertyId) return siteFactsWithoutProperty(input);
    const site = await this.customers.property(input.propertyId);
    const taken = fresh && (await subsidyTakenBy(this.db, input.propertyId)) !== null;
    return taken ? { ...site, subsidyClaimed: true } : site;
  }

  /** Catalog products picked for optional items and gifts. */
  private async extraProducts(
    input: QuotationPreviewInput,
    fresh: boolean,
  ): Promise<Map<string, ProductRow>> {
    const ids = [...new Set((input.extras ?? []).flatMap((extra) => extra.productId ?? []))];
    if (ids.length === 0) return new Map();
    const rows = await this.db.select().from(products).where(inArray(products.id, ids));
    if (rows.length !== ids.length) {
      throw invalid('A product on an extra line is not in the catalog.', {
        extras: 'Pick the product again.',
      });
    }
    if (fresh) for (const row of rows) assertQuotable(row, 'extras');
    return new Map(rows.map((row) => [row.id, row]));
  }

  /** The closest panel of the other kind (DCR ↔ non-DCR), for the side-by-side comparison. */
  private async alternativePanel(panel: ProductRow): Promise<ProductRow | null> {
    const candidates = await this.db
      .select()
      .from(products)
      .where(
        and(
          eq(products.category, 'panel'),
          eq(products.active, true),
          eq(products.dcr, !panel.dcr),
        ),
      );
    const target = panel.wattageWp ?? 0;
    return (
      candidates.sort(
        (left, right) =>
          Math.abs((left.wattageWp ?? 0) - target) - Math.abs((right.wattageWp ?? 0) - target),
      )[0] ?? null
    );
  }

  private async product(
    id: string,
    category: ProductRow['category'],
    field: string,
    against: AcceptedPricing | undefined,
  ): Promise<ProductRow> {
    // A survey revision keeps the accepted quote's products as quoted, even if archived since.
    const row = asQuoted(await this.catalog.product(id), against?.snapshot);
    if (!against) assertQuotable(row, field);
    if (row.category !== category || (category === 'panel' && !row.wattageWp)) {
      throw invalid(`Choose a ${category} for this line.`, {
        [field]: `This is not a ${category}.`,
      });
    }
    return row;
  }
}
