import { describe, expect, it } from 'vitest';
import { priceCutWaitsOn } from './price-cut-approval';

const quote = (over: Partial<Parameters<typeof priceCutWaitsOn>[0]> = {}) => ({
  status: 'draft' as const,
  discountApprovedByUserId: null,
  snapshot: { discountNeedsApproval: true },
  ...over,
});

describe('priceCutWaitsOn', () => {
  it('waits while the quotation is open and nobody approved', () => {
    expect(priceCutWaitsOn(quote())).toBe(true);
    expect(priceCutWaitsOn(quote({ status: 'sent' }))).toBe(true);
    expect(priceCutWaitsOn(quote({ discountApprovedByUserId: 'boss' }))).toBe(false);
  });

  it('never waits on a replaced or closed quotation (QA A-35)', () => {
    for (const status of ['superseded', 'rejected', 'accepted'] as const)
      expect(priceCutWaitsOn(quote({ status }))).toBe(false);
  });

  it('does not wait for a cut inside the limit', () => {
    expect(priceCutWaitsOn(quote({ snapshot: {} }))).toBe(false);
    expect(priceCutWaitsOn(quote({ snapshot: null }))).toBe(false);
  });
});
