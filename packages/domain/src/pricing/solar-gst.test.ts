import { describe, expect, it } from 'vitest';
import { buildTaxInvoice } from '../finance/tax-invoice';
import { gstRateRows, solarGstBp, withSolarGst } from './solar-gst';

const card = { goodsTaxBp: 500, serviceTaxBp: 1_800 };
const lines = [{ taxRateBp: 500 }, { taxRateBp: 1_800 }];

describe('the solar GST rule', () => {
  it('makes 8.9% of 5% on goods and 18% on service', () => {
    expect(solarGstBp(500, 1_800)).toBe(890);
  });

  it('leaves the lines alone when the card does not use it', () => {
    expect(withSolarGst(card, lines)).toEqual(lines);
    expect(withSolarGst({ ...card, solarGst: false }, lines)).toEqual(lines);
  });

  it('taxes every line at the one rate when it does', () => {
    expect(withSolarGst({ ...card, solarGst: true }, lines).map((line) => line.taxRateBp)).toEqual([
      890, 890,
    ]);
  });

  it('shows the value as 70% at 5% and 30% at 18%', () => {
    const [goods, service] = gstRateRows([
      {
        taxRateBp: 890,
        taxablePaise: 10_000_000,
        cgstPaise: 445_000,
        sgstPaise: 445_000,
        igstPaise: 0,
      },
    ]);
    expect(goods).toEqual({
      taxRateBp: 500,
      taxablePaise: 7_000_000,
      cgstPaise: 175_000,
      sgstPaise: 175_000,
      igstPaise: 0,
    });
    expect(service).toEqual({
      taxRateBp: 1_800,
      taxablePaise: 3_000_000,
      cgstPaise: 270_000,
      sgstPaise: 270_000,
      igstPaise: 0,
    });
  });

  it('keeps an invoice adding up exactly, with odd paise and an ordinary line', () => {
    const line = {
      description: 'x',
      hsnSac: null,
      quantity: 1,
      unit: 'nos',
      contingencyPaise: 0,
      discountPaise: 0,
    };
    const invoice = buildTaxInvoice(
      [
        { ...line, amountPaise: 12_345_677, taxRateBp: 890, taxPaise: 1_098_800 },
        { ...line, amountPaise: 100_000, taxRateBp: 1_800, taxPaise: 18_000 },
      ],
      'intra_state',
    );
    expect(invoice.rates.map((row) => row.taxRateBp)).toEqual([500, 1_800]);
    const sum = (pick: (row: (typeof invoice.rates)[number]) => number) =>
      invoice.rates.reduce((total, row) => total + pick(row), 0);
    expect(sum((row) => row.taxablePaise)).toBe(invoice.totals.taxablePaise);
    expect(sum((row) => row.cgstPaise + row.sgstPaise)).toBe(invoice.totals.taxPaise);
  });
});
