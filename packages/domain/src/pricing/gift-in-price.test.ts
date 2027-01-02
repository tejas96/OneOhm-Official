import { describe, expect, it } from 'vitest';
import { atAcceptedPrice } from './accepted-prices';
import { giftCostInPrice, withGiftsInPrice } from './gift-in-price';
import { priceQuote, type QuoteLineInput } from './quote-pricing';

const line = (overrides: Partial<QuoteLineInput> = {}): QuoteLineInput => ({
  key: 'panel',
  description: 'Panels',
  category: 'panel',
  quantity: 10,
  unit: 'nos',
  unitPricePaise: 12_000_00,
  unitCostPaise: 10_000_00,
  taxRateBp: 890,
  basis: 'catalog',
  ...overrides,
});
const install = line({
  key: 'install',
  category: 'installation',
  quantity: 1,
  unitPricePaise: 30_000_00,
  unitCostPaise: 20_000_00,
  basis: 'default',
});
const gift = (overrides: Partial<QuoteLineInput> = {}) =>
  line({
    key: 'extra_1',
    category: 'other',
    quantity: 1,
    unitPricePaise: 0,
    unitCostPaise: 6_000_00,
    extra: 'gift',
    addToPrice: true,
    ...overrides,
  });
const price = (lines: readonly QuoteLineInput[], contingencyBp = 0, discountPaise = 0) =>
  priceQuote(withGiftsInPrice(lines, contingencyBp), { contingencyBp, discountPaise });
const rupees = (paise: number) => Math.abs(paise) <= 10_00;

describe('a gift in the price', () => {
  const plain = price([line(), install]);

  it('raises the price by its cost and keeps the margin', () => {
    const result = price([line(), install, gift()]);
    expect(rupees(result.subtotalPaise - plain.subtotalPaise - 6_000_00)).toBe(true);
    expect(rupees(result.marginPaise - plain.marginPaise)).toBe(true);
    expect(result.lines.at(-1)?.totalPaise).toBe(0);
  });

  it('shares it in proportion, and quantity × rate still adds up', () => {
    const [panels, work] = price([line(), install, gift()]).lines;
    expect(panels?.amountPaise).toBe(124_800_00);
    expect(work?.amountPaise).toBe(31_200_00);
    expect(panels?.amountPaise).toBe((panels?.quantity ?? 0) * (panels?.unitPricePaise ?? 0));
  });

  it('switched off, only lowers the margin', () => {
    const result = price([line(), install, gift({ addToPrice: false })]);
    expect(result.totalPaise).toBe(plain.totalPaise);
    expect(result.marginPaise).toBe(plain.marginPaise - 6_000_00);
  });

  it('does not add more through the contingency', () => {
    const before = price([line(), install], 500);
    const after = price([line(), install, gift()], 500);
    expect(rupees(after.marginPaise - before.marginPaise)).toBe(true);
  });

  it('keeps the discount whole', () => {
    const before = price([line(), install], 0, 5_000_00);
    const after = price([line(), install, gift()], 0, 5_000_00);
    expect(after.discountPaise).toBe(5_000_00);
    expect(rupees(after.marginPaise - before.marginPaise)).toBe(true);
  });

  it('counts the quantity and every switched-on gift, and no other', () => {
    expect(
      giftCostInPrice([
        gift({ quantity: 3 }),
        gift({ unitCostPaise: 500_00 }),
        gift({ addToPrice: false }),
        gift({ extra: 'charge' }),
      ]),
    ).toBe(18_500_00);
  });

  it('leaves lines typed by hand alone', () => {
    const charge = line({ key: 'extra_2', quantity: 1, extra: 'charge' });
    const lines = withGiftsInPrice([line(), charge, gift()], 0);
    expect(lines[1]).toEqual(charge);
  });

  it('changes nothing without a cost, or without a system to carry it', () => {
    const free = [line(), gift({ unitCostPaise: 0 })];
    expect(withGiftsInPrice(free, 0)).toBe(free);
    expect(withGiftsInPrice([gift()], 0)).toHaveLength(1);
  });

  it('is not added twice when an accepted quotation is priced again', () => {
    const accepted = withGiftsInPrice([line(), install, gift()], 0);
    const [saved] = accepted;
    const product = { id: 'p', name: 'Panel', unit: 'nos', pricePaise: 1, costPaise: 1 };
    const again = atAcceptedPrice(
      { ...product, taxRateBp: 0 },
      saved ? [{ ...saved, key: 'panel' }] : [],
      'panel',
    );
    expect(again.pricePaise).toBe(12_000_00);
  });
});
