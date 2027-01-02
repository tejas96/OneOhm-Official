import type { Product, QuotationDetail, QuotationPreview } from '@oneohm/api-contracts';
import { panelOfKind, targetWpWith } from '@oneohm/domain';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Session } from '../support/http';
import { addProduct, panelBody, retireProducts } from '../support/products';
import { newCustomer, quoteInput } from '../support/sales';

// The DCR / non-DCR box shows what the customer pays with the other panel. Tapping it must
// give exactly that price, whether the panels were counted by hand or a size was typed.
describe('DCR and non-DCR comparison', () => {
  let admin: Session;
  let panels: Product[];
  let propertyId: string;

  beforeAll(async () => {
    admin = await Session.admin();
    // As on a real price list: brands share a wattage, so the nearest alone does not decide.
    for (const [brand, dcr, wattageWp, pricePaise] of [
      ['Zeta', false, 530, 9_381_00],
      ['Beta', false, 530, 8_755_00],
      ['Alpha', false, 530, 8_755_00],
      ['Gamma', false, 600, 10_265_00],
      ['Zeta', true, 530, 15_009_00],
      ['Beta', true, 530, 14_696_00],
      ['Delta', true, 490, 12_431_00],
      ['Gamma', true, 600, 17_699_00],
    ] as const) {
      const costPaise = Math.round(pricePaise * 0.8);
      const range = { minWattageWp: wattageWp, maxWattageWp: wattageWp + 20 };
      await addProduct(
        admin,
        panelBody({ brand, dcr, wattageWp, ...range, pricePaise, costPaise }),
      );
    }
    const products = await admin.get<Product[]>('/catalog/products');
    panels = products.filter((product) => product.category === 'panel' && product.active);
    propertyId = (await newCustomer(admin, { name: 'Compare Home (test)' })).propertyId;
  });

  afterAll(retireProducts);

  const preview = (body: object) => admin.post<QuotationPreview>('/quotations/preview', body);

  /** The box's price for the other panel, and the price after switching to it. */
  const both = async (
    dcr: boolean,
    size: { targetWp?: number; panelCount?: number },
    from = panels.find((panel) => panel.dcr === dcr) as Product,
  ) => {
    const other = panelOfKind(panels, !dcr, from) as Product;
    const targetWp = size.targetWp ?? (size.panelCount ?? 0) * (from.wattageWp ?? 0);
    const base = { ...(await quoteInput(admin)), propertyId, panelCount: size.panelCount ?? null };
    const shown = await preview({ ...base, targetWp, panelProductId: from.id });
    const switched = await preview({
      ...base,
      targetWp: targetWpWith({ targetWp, panelCount: size.panelCount }, other),
      panelProductId: other.id,
    });
    return {
      box: shown.comparison?.[dcr ? 'nonDcr' : 'dcr'],
      chosen: shown.comparison?.[dcr ? 'dcr' : 'nonDcr'],
      now: shown.totals,
      tap: switched.totals,
    };
  };

  it('keeps panels counted by hand, both ways', async () => {
    for (const panelCount of [2, 3, 5, 6, 9, 12, 19, 37]) {
      for (const dcr of [true, false]) {
        const { box, chosen, now, tap } = await both(dcr, { panelCount });
        expect(box).toEqual(tap);
        expect(chosen).toEqual(now);
        expect(box?.moduleCount).toBe(panelCount);
      }
    }
  });

  it('keeps a typed size, both ways', async () => {
    for (const targetWp of [1_000, 2_750, 3_000, 3_300, 5_000, 10_000]) {
      for (const dcr of [true, false]) {
        const { box, tap } = await both(dcr, { targetWp });
        expect(box).toEqual(tap);
      }
    }
  });

  it('lands on the same panel as a tap, from every panel on sale', async () => {
    expect(panels.length).toBeGreaterThan(8);
    for (const from of panels) {
      const { box, tap } = await both(from.dcr, { panelCount: 7 }, from);
      expect([from.name, box]).toEqual([from.name, tap]);
    }
  });

  it('saves with the count, and refuses a wrong one', async () => {
    const panel = panels.find((entry) => !entry.dcr) as Product;
    const body = {
      ...(await quoteInput(admin)),
      propertyId,
      panelProductId: panel.id,
      targetWp: 5 * (panel.wattageWp ?? 0),
    };
    const saved = await admin.post<QuotationDetail>('/quotations', { ...body, panelCount: 5 });
    expect(saved.totals.moduleCount).toBe(5);
    for (const panelCount of [0, -1, 2.5, '5'])
      expect((await admin.raw('POST', '/quotations/preview', { ...body, panelCount })).status).toBe(
        400,
      );
  });
});
