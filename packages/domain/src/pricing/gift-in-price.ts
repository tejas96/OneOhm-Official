import type { QuoteLineInput } from './quote-pricing';

const BP = 10_000;

/** A gift whose cost the price carries: free on paper, paid for by the system's lines. */
export const giftInPrice = (line: Pick<QuoteLineInput, 'extra' | 'addToPrice'>): boolean =>
  line.extra === 'gift' && line.addToPrice === true;

/** What the gifts switched into the price cost OneOhm, before GST. */
export const giftCostInPrice = (lines: readonly QuoteLineInput[]): number =>
  lines
    .filter(giftInPrice)
    .reduce((sum, line) => sum + Math.round(line.quantity * line.unitCostPaise), 0);

/**
 * The gifts' cost shared over the system's own lines in proportion to their price, as a
 * higher margin would be: the customer pays it without seeing it, and quantity × rate
 * still adds up. Each line keeps the part of its rate that pays for gifts, so an accepted
 * quotation priced again does not carry it twice. Lines added by hand stay as typed.
 */
export function withGiftsInPrice(
  lines: readonly QuoteLineInput[],
  contingencyBp: number,
): readonly QuoteLineInput[] {
  const cost = giftCostInPrice(lines);
  if (cost <= 0) return lines;
  const weight = (line: QuoteLineInput) =>
    line.extra !== undefined
      ? 0
      : line.quantity *
        line.unitPricePaise *
        (line.basis === 'default' ? 1 + contingencyBp / BP : 1);
  const base = lines.reduce((sum, line) => sum + weight(line), 0);
  if (base <= 0) return lines;
  return lines.map((line) => {
    if (line.extra !== undefined) return line;
    const giftUnitPaise = Math.round((line.unitPricePaise * cost) / base);
    return { ...line, unitPricePaise: line.unitPricePaise + giftUnitPaise, giftUnitPaise };
  });
}
