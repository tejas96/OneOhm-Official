import type { ProjectChangeImpact, ProjectMaterial, QuotationDetail } from '@oneohm/api-contracts';
import { beforeAll, describe, expect, it } from 'vitest';
import { Session } from '../support/http';
import { catalog, createQuotation, newCustomer, quoteInput, sellProject } from '../support/sales';

// Sales quote more than one battery on a hybrid system. The price, the saved quotation, a
// revision, the PDF and the store all work with that count.
describe('Battery count on a quotation', () => {
  let admin: Session;
  let items: Awaited<ReturnType<typeof catalog>>;

  beforeAll(async () => {
    admin = await Session.admin();
    items = await catalog(admin);
  });

  const batteryLine = (quotation: QuotationDetail) =>
    quotation.lines.find((line) => line.key === 'battery');

  it('prices and saves every battery', async () => {
    const customer = await newCustomer(admin, { name: 'Three Battery Home (test)' });
    const one = await createQuotation(admin, customer, { battery: true });
    const three = await createQuotation(admin, customer, {
      battery: true,
      extra: { batteryQuantity: 3 },
    });
    expect(one.input.batteryQuantity).toBe(1);
    expect(three.input.batteryQuantity).toBe(3);
    expect(batteryLine(three)?.quantity).toBe(3);
    expect(batteryLine(three)?.amountPaise).toBe((batteryLine(one)?.amountPaise ?? 0) * 3);
    expect(three.totals.totalPaise).toBeGreaterThan(one.totals.totalPaise);
    expect((await admin.download(`/quotations/${three.id}/pdf`)).status).toBe(200);
  });

  it('forgets the count when there is no battery', async () => {
    const customer = await newCustomer(admin, { name: 'No Battery Home (test)' });
    const quotation = await createQuotation(admin, customer, { extra: { batteryQuantity: 4 } });
    expect(quotation.input.batteryQuantity).toBe(1);
    expect(batteryLine(quotation)).toBeUndefined();
  });

  it('refuses wrong counts, batteries and sizes, and takes the largest allowed', async () => {
    const base = await quoteInput(admin, { battery: true });
    const customer = await newCustomer(admin, { name: 'Wrong Input Home (test)' });
    const status = async (body: object) =>
      (
        await admin.raw('POST', '/quotations/preview', {
          ...base,
          propertyId: customer.propertyId,
          ...body,
        })
      ).status;
    const inverter = base.inverterProductId;
    expect(await status({})).toBe(200);
    expect(await status({ batteryQuantity: 50 })).toBe(200);
    for (const batteryQuantity of [0, -1, 1.5, 51, '2', null])
      expect([batteryQuantity, await status({ batteryQuantity })]).toEqual([batteryQuantity, 400]);
    const wrong = {
      panelAsBattery: { batteryProductId: items.dcrPanel },
      noInverter: { inverterProductId: undefined, inverters: [] },
      zeroInverters: { inverters: [{ productId: inverter, quantity: 0 }] },
      tooManyInverters: { inverters: [{ productId: inverter, quantity: 51 }] },
      tooSmall: { targetWp: 499 },
      tooLarge: { targetWp: 2_000_001 },
      halfWatt: { targetWp: 3000.5 },
    };
    for (const [name, body] of Object.entries(wrong))
      expect([name, await status(body)]).toEqual([name, 400]);
    const unknown = await status({ batteryProductId: '00000000-0000-4000-8000-000000000000' });
    expect([400, 404]).toContain(unknown);
  });

  it('keeps the count on a revision', async () => {
    const customer = await newCustomer(admin, { name: 'Revised Battery Home (test)' });
    const first = await createQuotation(admin, customer, {
      battery: true,
      extra: { batteryQuantity: 2 },
    });
    const next = await admin.post<QuotationDetail>('/quotations', {
      ...first.input,
      batteryQuantity: 4,
    });
    expect(next.input.batteryQuantity).toBe(4);
    const before = await admin.get<QuotationDetail>(`/quotations/${first.id}`);
    expect(before.input.batteryQuantity).toBe(2);
    expect(before.totals).toEqual(first.totals);
  });

  it('asks the store for every battery', async () => {
    const sale = await sellProject(admin, {
      name: 'Two Battery Project (test)',
      battery: true,
      extra: { batteryQuantity: 2 },
    });
    const material = await admin.get<ProjectMaterial>(`/projects/${sale.project.id}/material`);
    const need = material.requirements.find((row) => row.productId === items.battery5k);
    expect(need?.needed).toBe(2);

    // A scope change moves the count; an older client that sends none keeps it.
    const { input } = sale.quotation;
    const change = {
      targetWp: input.targetWp,
      panelProductId: input.panelProductId,
      inverters: input.inverters,
      batteryProductId: input.batteryProductId,
      structureType: input.structureType,
      extras: [],
      reason: 'One more battery (test)',
    };
    const preview = (body: object) =>
      admin.raw('POST', `/projects/${sale.project.id}/changes/preview`, body);
    const more = (await preview({ ...change, batteryQuantity: 3 })).body as ProjectChangeImpact;
    expect(more.kinds).toEqual(['battery_changed']);
    expect(more.scope.before.battery).toContain('× 2');
    expect(more.scope.after.battery).toContain('× 3');
    const kept = await preview({ ...change, targetWp: input.targetWp + 1000 });
    expect((kept.body as ProjectChangeImpact).kinds).toEqual(['capacity']);
  });

  it('prices exactly the panels counted by hand', async () => {
    const base = await quoteInput(admin);
    const customer = await newCustomer(admin, { name: 'Five Panel Home (test)' });
    for (const count of [5, 6, 7]) {
      const quotation = await admin.post<QuotationDetail>('/quotations', {
        ...base,
        targetWp: count * 545,
        propertyId: customer.propertyId,
      });
      expect(quotation.totals.moduleCount).toBe(count);
      expect(quotation.totals.capacityWp).toBe(count * 545);
    }
  });
});
