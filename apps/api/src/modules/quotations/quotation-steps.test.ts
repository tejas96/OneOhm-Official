import { describe, expect, it } from 'vitest';
import { assertAcceptable, assertSendable } from './quotation-steps';
import { assertWorthSelling } from './quote-checks';

const TODAY = '2026-12-22';
const quote = (over: object = {}) => ({
  status: 'sent' as const,
  validUntil: TODAY,
  discountPendingApproval: false,
  ...over,
});

describe('sending and accepting a quotation', () => {
  it('works up to and on the last day', () => {
    expect(() => assertAcceptable(quote(), TODAY)).not.toThrow();
    expect(() => assertSendable(quote({ status: 'draft' }), TODAY)).not.toThrow();
  });

  it('stops after the last day (QA A-34)', () => {
    const old = quote({ validUntil: '2026-12-20' });
    expect(() => assertAcceptable(old, TODAY)).toThrow(/ended on 20 Dec 2026.*Revise/);
    expect(() => assertSendable(old, TODAY)).toThrow(/ended on/);
  });
});

describe('assertWorthSelling', () => {
  const cut = { unitPricePaise: -50_000_000 } as never;

  it('refuses a discount larger than the price (QA A-31)', () => {
    expect(() =>
      assertWorthSelling(
        { discountPaise: 9_999_999_900, extras: [] },
        { discountPaise: 26_229_100, totalPaise: 0 },
      ),
    ).toThrow(/discount is as much as the price/);
  });

  it('refuses price cuts that take the total below zero (QA A-32)', () => {
    expect(() =>
      assertWorthSelling(
        { discountPaise: 0, extras: [cut] },
        { discountPaise: 0, totalPaise: -24_576_900 },
      ),
    ).toThrow(/price cut is more than the price/);
  });

  it('takes a normal discount, rounded to the rupee', () => {
    expect(() =>
      assertWorthSelling(
        { discountPaise: 500_050, extras: [] },
        { discountPaise: 500_000, totalPaise: 20_000_000 },
      ),
    ).not.toThrow();
  });
});
