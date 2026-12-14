import { describe, expect, it } from 'vitest';
import { leadInterestInputSchema } from './lead-interest.schema';
import { leadPageQuerySchema } from './list-page.schema';

const PARTNER = '7d3c2b1a-0f9e-4d8c-a7b6-5e4d3c2b1a09';

describe('lead interest input', () => {
  it('takes hot, warm, cold or null for temperature, nothing else', () => {
    for (const temperature of ['hot', 'warm', 'cold', null]) {
      expect(leadInterestInputSchema.safeParse({ temperature }).success).toBe(true);
    }
    expect(leadInterestInputSchema.safeParse({ temperature: 'lukewarm' }).success).toBe(false);
  });

  it('takes a listed bank by id or a typed bank name', () => {
    expect(leadInterestInputSchema.parse({ loanBank: { partnerId: PARTNER } }).loanBank).toEqual({
      partnerId: PARTNER,
    });
    expect(
      leadInterestInputSchema.parse({ loanBank: { name: '  Janata Sahakari ' } }).loanBank,
    ).toEqual({
      name: 'Janata Sahakari',
    });
  });

  it('refuses a blank bank name or a bad id', () => {
    expect(leadInterestInputSchema.safeParse({ loanBank: { name: ' ' } }).success).toBe(false);
    expect(leadInterestInputSchema.safeParse({ loanBank: { partnerId: 'sbi' } }).success).toBe(
      false,
    );
  });
});

describe('lead list filters', () => {
  it('filters by temperature and wants-loan', () => {
    const query = leadPageQuerySchema.parse({ temperature: 'hot', wantsLoan: 'true' });
    expect(query).toMatchObject({ temperature: 'hot', wantsLoan: 'true', filter: 'open' });
    expect(leadPageQuerySchema.safeParse({ temperature: 'boiling' }).success).toBe(false);
  });
});
