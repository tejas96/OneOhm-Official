import { describe, expect, it } from 'vitest';
import { interestColumns, leadLoanOf, loanBanksOf } from './lead-interest';

/** A database whose every select answers `rows`. */
const db = (rows: object[]) =>
  ({
    select: () => ({
      from: () => ({
        where: () => Object.assign(Promise.resolve(rows), { limit: async () => rows }),
      }),
    }),
  }) as never;

const PARTNER = 'p-1';

describe('lead interest columns', () => {
  it('touches only what was sent', async () => {
    expect(await interestColumns(db([]), {})).toEqual({});
    expect(await interestColumns(db([]), { temperature: 'hot' })).toEqual({ temperature: 'hot' });
    expect(await interestColumns(db([]), { temperature: null })).toEqual({ temperature: null });
  });

  it('clears the bank when the loan is turned off', async () => {
    const columns = await interestColumns(db([]), {
      wantsLoan: false,
      loanBank: { name: 'Janata Bank' },
    });
    expect(columns).toEqual({ wantsLoan: false, loanBankPartnerId: null, loanBankName: null });
  });

  it('a bank turns the loan on: listed by id, or typed by name', async () => {
    expect(
      await interestColumns(db([{ active: true }]), { loanBank: { partnerId: PARTNER } }),
    ).toEqual({ wantsLoan: true, loanBankPartnerId: PARTNER, loanBankName: null });
    expect(await interestColumns(db([]), { loanBank: { name: 'Janata Bank' } })).toEqual({
      wantsLoan: true,
      loanBankPartnerId: null,
      loanBankName: 'Janata Bank',
    });
  });

  it('refuses a bank that is not an active lending partner', async () => {
    await expect(
      interestColumns(db([{ active: false }]), { loanBank: { partnerId: PARTNER } }),
    ).rejects.toThrow('not on the lending partners list');
    await expect(interestColumns(db([]), { loanBank: { partnerId: PARTNER } })).rejects.toThrow();
  });
});

describe('lead loan read', () => {
  it('names a listed bank by its current name, a typed one as typed', async () => {
    const banks = await loanBanksOf(db([{ id: PARTNER, name: 'SBI' }]), [
      { id: 'a', loanBankPartnerId: PARTNER, loanBankName: null },
      { id: 'b', loanBankPartnerId: null, loanBankName: 'Janata Bank' },
      { id: 'c', loanBankPartnerId: null, loanBankName: null },
    ]);
    expect(banks.get('a')).toEqual({ partnerId: PARTNER, name: 'SBI' });
    expect(banks.get('b')).toEqual({ partnerId: null, name: 'Janata Bank' });
    expect(banks.has('c')).toBe(false);
  });

  it('gives Create project the loan only when the lead wants one', async () => {
    expect(await leadLoanOf(db([]), null)).toBeNull();
    expect(
      await leadLoanOf(db([{ wantsLoan: false, partnerId: null, name: null }]), 'l'),
    ).toBeNull();
    expect(
      await leadLoanOf(db([{ wantsLoan: true, partnerId: PARTNER, name: 'old' }]), 'l'),
    ).toEqual({ partnerId: PARTNER, name: null });
    expect(
      await leadLoanOf(db([{ wantsLoan: true, partnerId: null, name: 'Janata Bank' }]), 'l'),
    ).toEqual({ partnerId: null, name: 'Janata Bank' });
  });
});
