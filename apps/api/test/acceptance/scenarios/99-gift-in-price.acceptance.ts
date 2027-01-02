import type { ProjectChangeImpact, QuotationDetail, QuotationPreview } from '@oneohm/api-contracts';
import { beforeAll, describe, expect, it } from 'vitest';
import { rows } from '../support/db';
import { Session } from '../support/http';
import { createQuotation, newCustomer, quoteInput, sellProject } from '../support/sales';

// A gift can be free (its cost lowers the margin) or carried by the price (the margin stays
// and the customer never sees what it costs). An accepted price never carries it twice.
describe('A gift in the price', () => {
  let admin: Session;
  const COST = 6_000_00;
  const gift = (extra: object = {}) => ({
    kind: 'gift',
    description: 'Solar lamp',
    quantity: 1,
    unit: 'nos',
    unitPricePaise: 0,
    unitCostPaise: COST,
    reason: 'Festive offer (test)',
    ...extra,
  });
  const near = (actual: number, wanted: number) =>
    expect(Math.abs(actual - wanted)).toBeLessThanOrEqual(25_00);

  /** The price before GST; some lines carry a contingency share of it. */
  const net = (totals: { subtotalPaise: number; contingencyPaise: number }) =>
    totals.subtotalPaise + totals.contingencyPaise;

  beforeAll(async () => {
    admin = await Session.admin();
  });

  const quotes = async (name: string) => {
    const customer = await newCustomer(admin, { name });
    const make = (extras: object[]) => createQuotation(admin, customer, { extra: { extras } });
    return {
      customer,
      plain: await make([]),
      free: await make([gift()]),
      paid: await make([gift({ addToPrice: true })]),
    };
  };

  it('off lowers the margin; on raises the price and keeps the margin', async () => {
    const { plain, free, paid } = await quotes('Gift Home (test)');
    expect(free.totals.totalPaise).toBe(plain.totals.totalPaise);
    expect(free.totals.marginPaise).toBe(plain.totals.marginPaise - COST);
    near(paid.totals.marginPaise, plain.totals.marginPaise);
    near(net(paid.totals) - net(plain.totals), COST);
    expect(paid.totals.totalPaise).toBeGreaterThan(plain.totals.totalPaise + COST);
    expect(paid.totals.subsidyPaise).toBe(plain.totals.subsidyPaise);
  });

  it('never shows the amount on the gift, and sends no hidden part of a rate', async () => {
    const { paid } = await quotes('Quiet Gift Home (test)');
    const line = paid.lines.find((row) => row.extra === 'gift');
    expect(line).toMatchObject({ amountPaise: 0, totalPaise: 0, addToPrice: true });
    expect(JSON.stringify(paid)).not.toContain('giftUnitPaise');
    expect(paid.lines.reduce((sum, row) => sum + row.totalPaise, 0)).toBe(paid.totals.totalPaise);
    expect((await admin.download(`/quotations/${paid.id}/pdf`)).status).toBe(200);
  });

  it('a revision starts with the switch as it was, and can turn it off', async () => {
    const { plain, paid } = await quotes('Revised Gift Home (test)');
    const again = await admin.post<QuotationDetail>('/quotations', paid.input);
    expect(again.totals).toEqual(paid.totals);
    const off = await admin.post<QuotationDetail>('/quotations', {
      ...paid.input,
      extras: paid.input.extras?.map((extra) => ({ ...extra, addToPrice: false })),
    });
    expect(off.totals.totalPaise).toBe(plain.totals.totalPaise);
  });

  it('refuses the switch without a cost, or on a line that is no gift', async () => {
    const base = await quoteInput(admin);
    const status = async (line: object) =>
      (await admin.raw('POST', '/quotations/preview', { ...base, extras: [line] })).status;
    expect(await status(gift({ addToPrice: true }))).toBe(200);
    expect(await status(gift({ addToPrice: true, unitCostPaise: 0 }))).toBe(400);
    expect(await status(gift({ addToPrice: 'yes' }))).toBe(400);
    const charge = { ...gift({ addToPrice: true }), kind: 'charge', unitPricePaise: 1_000_00 };
    expect(await status(charge)).toBe(400);
  });

  it('counts the quantity, and prices the DCR comparison with it too', async () => {
    const base = await quoteInput(admin);
    const price = (extras: object[]) =>
      admin.post<QuotationPreview>('/quotations/preview', { ...base, extras });
    const plain = await price([]);
    const three = await price([gift({ addToPrice: true, quantity: 3 })]);
    near(net(three.totals) - net(plain.totals), COST * 3);
    if (plain.comparison && three.comparison)
      near(net(three.comparison.nonDcr) - net(plain.comparison.nonDcr), COST * 3);
  });

  it('an accepted price does not carry it twice when the scope changes', async () => {
    const sale = await sellProject(admin, {
      name: 'Gift Project (test)',
      extra: { extras: [gift({ addToPrice: true })] },
    });
    const { input } = sale.quotation;
    const change = (extras: object[]) => ({
      targetWp: input.targetWp,
      panelProductId: input.panelProductId,
      inverters: input.inverters,
      batteryProductId: null,
      structureType: input.structureType,
      extras,
      reason: 'One more line (test)',
    });
    const preview = (extras: object[]) =>
      admin.raw('POST', `/projects/${sale.project.id}/changes/preview`, change(extras));
    const kept = input.extras ?? [];
    // A second gift, free: nothing may move.
    const same = (await preview([...kept, gift({ description: 'Cap' })]))
      .body as ProjectChangeImpact;
    near(same.price.differencePaise, 0);
    // The switch on an accepted line stays as accepted.
    const flipped = await preview([gift({ addToPrice: false })]);
    expect(flipped.status).toBe(400);
    const [saved] = await rows<{ carrying: string }>(
      `SELECT count(*) AS carrying FROM quotation_lines WHERE quotation_id = $1 AND gift_unit_paise > 0`,
      [sale.quotation.id],
    );
    expect(Number(saved?.carrying)).toBeGreaterThan(1);
  });
});
