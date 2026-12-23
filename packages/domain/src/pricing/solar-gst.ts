import type { CostingCard } from './costing-card';

const BP = 10_000;

/**
 * Solar supplied and installed under one contract is taxed as 70% goods and 30% service of the
 * whole price, whatever the lines say (Notification 9/2025-Central Tax (Rate), Schedule I,
 * serial 437, explanation; the service is serial 38 of Notification 11/2017).
 */
export const SOLAR_GOODS_SHARE_BP = 7_000;

/** The one rate every line carries under the rule: 5% goods and 18% service make 8.9%. */
export const solarGstBp = (goodsTaxBp: number, serviceTaxBp: number): number =>
  Math.round((SOLAR_GOODS_SHARE_BP * goodsTaxBp + (BP - SOLAR_GOODS_SHARE_BP) * serviceTaxBp) / BP);

/** The quotation's lines at the solar rate when the card uses the rule, else as they are. */
export function withSolarGst<T extends { readonly taxRateBp: number }>(
  card: Pick<CostingCard, 'solarGst' | 'goodsTaxBp' | 'serviceTaxBp'>,
  lines: readonly T[],
): readonly T[] {
  if (!card.solarGst) return lines;
  const taxRateBp = solarGstBp(card.goodsTaxBp, card.serviceTaxBp);
  return lines.map((line) => ({ ...line, taxRateBp }));
}

/** The goods rates the law has had for solar devices, and the service rate. */
const GOODS_RATES_BP = [500, 1_200] as const;
const SERVICE_RATE_BP = 1_800;

export interface TaxedValue {
  readonly taxRateBp: number;
  readonly taxablePaise: number;
  readonly cgstPaise: number;
  readonly sgstPaise: number;
  readonly igstPaise: number;
}

/**
 * One row per real GST rate, lowest first, for the invoice and the return: a value taxed at the
 * solar rate becomes its goods row and its service row. The rows add up to the lines exactly.
 */
export function gstRateRows(lines: readonly TaxedValue[]): TaxedValue[] {
  const rows = new Map<number, TaxedValue>();
  const add = (row: TaxedValue) => {
    const seen = rows.get(row.taxRateBp);
    rows.set(row.taxRateBp, {
      taxRateBp: row.taxRateBp,
      taxablePaise: (seen?.taxablePaise ?? 0) + row.taxablePaise,
      cgstPaise: (seen?.cgstPaise ?? 0) + row.cgstPaise,
      sgstPaise: (seen?.sgstPaise ?? 0) + row.sgstPaise,
      igstPaise: (seen?.igstPaise ?? 0) + row.igstPaise,
    });
  };
  for (const row of sumByRate(lines)) for (const part of solarParts(row)) add(part);
  return [...rows.values()].sort((a, b) => a.taxRateBp - b.taxRateBp);
}

function sumByRate(lines: readonly TaxedValue[]): TaxedValue[] {
  return [...new Set(lines.map((line) => line.taxRateBp))].map((taxRateBp) => {
    const at = lines.filter((line) => line.taxRateBp === taxRateBp);
    const sum = (pick: (line: TaxedValue) => number) =>
      at.reduce((total, line) => total + pick(line), 0);
    return {
      taxRateBp,
      taxablePaise: sum((line) => line.taxablePaise),
      cgstPaise: sum((line) => line.cgstPaise),
      sgstPaise: sum((line) => line.sgstPaise),
      igstPaise: sum((line) => line.igstPaise),
    };
  });
}

function solarParts(row: TaxedValue): TaxedValue[] {
  const goodsRate = GOODS_RATES_BP.find(
    (rate) => solarGstBp(rate, SERVICE_RATE_BP) === row.taxRateBp,
  );
  if (goodsRate === undefined) return [row];
  const goodsTax = (paise: number) =>
    Math.round((paise * SOLAR_GOODS_SHARE_BP * goodsRate) / (BP * row.taxRateBp));
  const goods: TaxedValue = {
    taxRateBp: goodsRate,
    taxablePaise: Math.round((row.taxablePaise * SOLAR_GOODS_SHARE_BP) / BP),
    cgstPaise: goodsTax(row.cgstPaise),
    sgstPaise: goodsTax(row.sgstPaise),
    igstPaise: goodsTax(row.igstPaise),
  };
  return [
    goods,
    {
      taxRateBp: SERVICE_RATE_BP,
      taxablePaise: row.taxablePaise - goods.taxablePaise,
      cgstPaise: row.cgstPaise - goods.cgstPaise,
      sgstPaise: row.sgstPaise - goods.sgstPaise,
      igstPaise: row.igstPaise - goods.igstPaise,
    },
  ];
}
