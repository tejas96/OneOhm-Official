import type { QuotationPreviewInput, QuotationTotals } from '@oneohm/api-contracts';
import {
  detailProblems,
  type ExtraLine,
  type RateCard,
  structureKindProblem,
  zeroCostLines,
} from '@oneohm/domain';
import { invalid } from '../../common/http/errors';
import type { QuotedLine } from './quotation-totals';

/**
 * New and edited quotes may only use products in use. An archived product stays on the
 * quotes that already have it, but cannot be priced again.
 */
export function assertQuotable(
  product: { readonly active: boolean; readonly name: string },
  field: string,
): void {
  if (product.active) return;
  throw invalid(`${product.name} is archived, so it cannot go on a quote.`, {
    [field]: 'Pick a product that is in use.',
  });
}

/**
 * A quotation's structure kind must be on the card it is priced with, and a new quote may
 * not use an archived one. Its own detail may only name rates the card still has.
 */
export function assertPriceable(
  rates: RateCard,
  input: QuotationPreviewInput,
  newQuote: boolean,
): void {
  const kind = structureKindProblem(rates, input.structureType);
  if (kind === 'unknown' || (kind === 'archived' && newQuote)) {
    throw invalid(
      kind === 'archived'
        ? 'This structure kind is archived, so it cannot go on a new quote.'
        : 'This structure kind is not on the rate card this quote is priced with.',
      { structureType: 'Pick another structure kind.' },
    );
  }
  const problems = input.costing ? detailProblems(rates, input.costing) : [];
  if (problems.length === 0) return;
  throw invalid(
    'Some of this quotation’s detail names rates that are no longer on the rate card.',
    Object.fromEntries(problems.map((problem) => [problem.path.join('.'), problem.message])),
  );
}

/**
 * A quotation must cost the customer something (QA A-31, A-32). The engine stops a discount
 * at the price, so one that did not fit whole was larger than it; price cuts by hand have
 * no such stop and took the total below zero.
 */
export function assertWorthSelling(
  input: Pick<QuotationPreviewInput, 'discountPaise' | 'extras'>,
  totals: Pick<QuotationTotals, 'discountPaise' | 'totalPaise'>,
): void {
  const ONE_RUPEE = 100;
  if (totals.totalPaise > 0 && input.discountPaise - totals.discountPaise < ONE_RUPEE) return;
  const cuts = (input.extras ?? []).some((extra) => extra.unitPricePaise < 0);
  if (cuts && totals.totalPaise <= 0)
    throw invalid('The price cut is more than the price.', {
      extras: 'The price cut is more than the price. Make it smaller.',
    });
  throw invalid('The discount is as much as the price, or more.', {
    discountPaise: 'Type a discount smaller than the price.',
  });
}

/** A gift can only be added to the price when its cost is known; else nothing would be added. */
export function assertGiftCosts(extras: readonly ExtraLine[]): void {
  const unknown = extras.filter((extra) => extra.addToPrice && extra.unitCostPaise <= 0);
  if (unknown.length === 0) return;
  const message = `${unknown.map((extra) => extra.description).join(', ')} has no cost yet, so it cannot be added to the price.`;
  throw invalid(message, { extras: `${message} Add the cost, or turn the switch off.` });
}

/** Cost plus target margin prices from cost: an item with no cost would sell at ₹0. */
export function assertCostsKnown(rates: RateCard, lines: readonly QuotedLine[]): void {
  const free = zeroCostLines(rates, lines);
  if (free.length === 0) return;
  throw invalid(
    `Prices come from cost plus the target margin, but these have no cost yet, so they would be quoted at ₹0: ${free.join(', ')}. Add their cost in Settings → Products or the rate card.`,
  );
}
