import { rateUses } from './card-checks';
import { type CostingCard, type RateLine, rateLineOf, type SiteSetup } from './costing-card';

export type CardWarningCode =
  | 'zero_price'
  | 'zero_structure'
  | 'below_cost'
  | 'double_labour'
  | 'no_labour'
  | 'margin_no_cost'
  | 'margin_products'
  | 'duplicate_name'
  | 'discount_limit'
  | 'zero_gst'
  | 'parts_take_over';

export interface CardWarning {
  readonly code: CardWarningCode;
  /** The rate, the site type or the number the sentence names. */
  readonly label: string;
  /** The numbers behind it, so the same warning asks again when a price gets worse. */
  readonly basis: string;
}

/** What the card cannot tell itself. */
export interface CardFacts {
  /** Panels, inverters and batteries on sale that have no cost yet. */
  readonly productsWithoutCost: number;
}

/** A larger discount than this without approval is almost always a slip. */
const USUAL_DISCOUNT_BP = 2_000;

const warn = (code: CardWarningCode, label: string, ...basis: number[]): CardWarning => ({
  code,
  label,
  basis: basis.join('/'),
});
const siteName = (site: SiteSetup): string => site.name?.trim() || site.label;
const offeredSites = (card: CostingCard): SiteSetup[] =>
  Object.values(card.sites).filter((site) => !site.archived);

/** True when a new quotation can price with the rate: archived site types do not count. */
const isUsed = (card: CostingCard, line: RateLine): boolean =>
  rateUses(card, line.key).some((use) => use.site === null || !card.sites[use.site]?.archived);

/** What each rate line and per-kW structure costs the customer and OneOhm. */
interface Priced {
  readonly label: string;
  readonly price: number;
  /** The highest cost of any size. */
  readonly cost: number;
  /** Some size has no cost. */
  readonly noCost: boolean;
  readonly used: boolean;
  readonly zero: CardWarningCode;
}

function pricedParts(card: CostingCard): Priced[] {
  return [
    ...card.rateLines.map((line) => {
      const costs = line.productId
        ? [line.costPaise]
        : [line.costPaise, ...(line.steps ?? []).map((step) => step.costPaise)];
      return {
        label: line.label,
        price: line.pricePaise,
        cost: Math.max(...costs),
        noCost: costs.includes(0),
        used: isUsed(card, line),
        zero: 'zero_price' as const,
      };
    }),
    // The benchmark prices only a structure without parts.
    ...offeredSites(card)
      .filter((site) => site.parts.length === 0)
      .map((site) => ({
        label: siteName(site),
        price: site.perKw.pricePaise,
        cost: site.perKw.costPaise,
        noCost: site.perKw.costPaise === 0,
        used: true,
        zero: 'zero_structure' as const,
      })),
  ];
}

/** Prices are typed: a ₹0 that quotations use, and anything sold below its cost. */
const typedPriceWarnings = (card: CostingCard): CardWarning[] =>
  pricedParts(card).flatMap(({ label, price, cost, used, zero }) => [
    ...(used && price === 0 ? [warn(zero, label, price, cost)] : []),
    ...(price > 0 && cost > price ? [warn('below_cost', label, price, cost)] : []),
  ]);

/** Prices follow from cost: whatever has no cost makes the engine refuse the quotation. */
function marginWarnings(card: CostingCard, facts: CardFacts): CardWarning[] {
  const { travel } = card;
  return [
    ...pricedParts(card)
      .filter((part) => part.used && part.noCost)
      .map((part) => warn('margin_no_cost', part.label)),
    ...(travel.visits > 0 && travel.flatPaise === 0 ? [warn('margin_no_cost', travel.label)] : []),
    ...(facts.productsWithoutCost > 0
      ? [warn('margin_products', String(facts.productsWithoutCost))]
      : []),
  ];
}

/** The labour every job pays for, whatever its floor. */
const jobLabour = (card: CostingCard) =>
  card.jobItems.filter((item) => !item.fromFloor && rateLineOf(card, item.rate)?.kind === 'labour');

/** Installation per kW on every job, and a crew paid by the day on top. */
function doubleLabour(card: CostingCard): CardWarning[] {
  const perKw = jobLabour(card).some((item) => item.per === 'kw');
  if (!perKw) return [];
  return offeredSites(card)
    .filter((site) => site.crew.length > 0)
    .map((site) => warn('double_labour', siteName(site)));
}

/** No crew and no labour on every job: the quotation charges nothing for installation. */
function noLabour(card: CostingCard): CardWarning[] {
  if (jobLabour(card).length > 0) return [];
  return offeredSites(card)
    .filter((site) => site.crew.length === 0)
    .map((site) => warn('no_labour', siteName(site)));
}

function duplicateNames(card: CostingCard): CardWarning[] {
  const seen = new Map<string, number>();
  return card.rateLines.flatMap((line) => {
    const name = line.label.trim().toLowerCase();
    seen.set(name, (seen.get(name) ?? 0) + 1);
    return seen.get(name) === 2 ? [warn('duplicate_name', line.label.trim())] : [];
  });
}

/**
 * What looks wrong on a rate card that can still be saved. Give it the card with catalog
 * prices (`withCatalogPrices`), so a linked rate is judged by its product.
 */
export function cardWarnings(card: CostingCard, facts: CardFacts): CardWarning[] {
  const discount = card.discountApprovalBp ?? 0;
  return [
    ...(card.pricing.mode === 'margin' ? marginWarnings(card, facts) : typedPriceWarnings(card)),
    ...doubleLabour(card),
    ...noLabour(card),
    ...duplicateNames(card),
    ...(discount > USUAL_DISCOUNT_BP
      ? [warn('discount_limit', `${discount / 100}%`, discount)]
      : []),
    ...(card.goodsTaxBp === 0 ? [warn('zero_gst', 'goods')] : []),
    ...(card.serviceTaxBp === 0 ? [warn('zero_gst', 'services')] : []),
  ];
}

/** The first part on a structure ends its price per kW: easy to miss, and the price drops. */
const partsTakeOver = (next: CostingCard, before: CostingCard): CardWarning[] =>
  Object.entries(next.sites).flatMap(([key, site]) =>
    !site.archived &&
    site.parts.length > 0 &&
    before.sites[key]?.parts.length === 0 &&
    site.perKw.pricePaise + site.perKw.costPaise > 0
      ? [warn('parts_take_over', siteName(site))]
      : [],
  );

/** The warnings a change adds: what the saved card already had is not asked again. */
export function newCardWarnings(
  next: CostingCard,
  before: CostingCard,
  facts: CardFacts,
): CardWarning[] {
  const key = ({ code, label, basis }: CardWarning) => JSON.stringify([code, label, basis]);
  const known = new Set(cardWarnings(before, facts).map(key));
  return [
    ...cardWarnings(next, facts).filter((warning) => !known.has(key(warning))),
    ...partsTakeOver(next, before),
  ];
}
