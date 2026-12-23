import type { QuotationPreview, RateCardSettings } from '@oneohm/api-contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeDb, rows } from '../support/db';
import { Session } from '../support/http';
import { addProduct, goodsBody, retireProducts } from '../support/products';
import { quoteInput } from '../support/sales';

type Refusal = { code: string; fieldErrors?: Record<string, string> };

// Settings → Rate card: the second of two people who save it is told so, and nothing is lost.
describe('The rate card', () => {
  let admin: Session;
  let before: { id: string; name: string; rates: string } | undefined;
  const open = () => admin.get<RateCardSettings>('/settings/rate-card');
  const save = (rates: RateCardSettings['rates'], cardVersion: number) =>
    admin.raw<RateCardSettings & Refusal>(
      'PUT',
      `/settings/rate-card?cardVersion=${cardVersion}`,
      rates,
    );
  const priced = (card: RateCardSettings, key: string, pricePaise: number) => ({
    ...card.rates,
    rateLines: card.rates.rateLines.map((line) =>
      line.key === key ? { ...line, pricePaise } : line,
    ),
  });
  const priceOf = (card: RateCardSettings, key: string) =>
    card.rates.rateLines.find((line) => line.key === key)?.pricePaise;

  beforeAll(async () => {
    admin = await Session.admin();
    [before] = await rows<{ id: string; name: string; rates: string }>(
      'SELECT id, name, rates::text AS rates FROM rate_cards ORDER BY updated_at DESC LIMIT 1',
    );
  });
  afterAll(async () => {
    // By SQL: through the API an added structure kind can only be archived.
    if (before)
      await rows('UPDATE rate_cards SET name = $2, rates = $3::jsonb WHERE id = $1', [
        before.id,
        before.name,
        before.rates,
      ]);
    await retireProducts();
    await closeDb();
  });

  it('the second save of the rate card is refused', async () => {
    const opened = await open();
    const first = await save(priced(opened, 'installation', 555_500), opened.version);
    expect(first.status).toBe(200);
    expect(first.body.version).toBe(opened.version + 1);
    expect(priceOf(first.body, 'installation')).toBe(555_500);

    const travel = { ...opened.rates.travel, flatPaise: 222_200 };
    const second = await save({ ...opened.rates, travel }, opened.version);
    expect(second.status).toBe(409);
    expect(second.body.code).toBe('stale');
    const now = await open();
    expect(priceOf(now, 'installation')).toBe(555_500);
    expect(now.rates.travel.flatPaise).toBe(opened.rates.travel.flatPaise);
  });

  it('an old card reads as stale, not as another error', async () => {
    const opened = await open();
    const custom = opened.rates.sites.custom;
    const added = { ...opened.rates.sites, form_kind: { ...custom, name: 'Form kind (test)' } };
    expect((await save({ ...opened.rates, sites: added }, opened.version)).status).toBe(200);
    const late = await save(opened.rates, opened.version);
    expect(late.status).toBe(409);
    expect(late.body.code).toBe('stale');
  });

  it('a rate line takes only a product of its kind, counted in its unit', async () => {
    const opened = await open();
    const index = opened.rates.rateLines.findIndex(
      ({ kind, unit }) => kind === 'cable' && unit === 'm',
    );
    const box = `rateLines.${index}.productId`;
    const link = (card: RateCardSettings, productId: string | null) =>
      save(
        {
          ...card.rates,
          rateLines: card.rates.rateLines.map((line, at) =>
            at === index ? { ...line, productId } : line,
          ),
        },
        card.version,
      );
    const switchgear = await addProduct(admin, goodsBody('electrical', 'nos'));
    const drum = await addProduct(admin, goodsBody('cable', 'lot'));
    for (const wrong of [switchgear, drum]) {
      const refused = await link(opened, wrong.id);
      expect(refused.status, wrong.name).toBe(400);
      expect(refused.body.fieldErrors).toHaveProperty([box]);
    }

    const cable = await addProduct(admin, goodsBody('cable', 'm'));
    const linked = await link(opened, cable.id);
    expect(linked.status).toBe(200);
    for (const change of [{ unit: 'lot' }, { category: 'other' }, { active: false }]) {
      const refused = await admin.raw<Refusal>('PATCH', `/catalog/products/${cable.id}`, change);
      expect(refused.status, JSON.stringify(change)).toBe(409);
      expect(refused.body.code).toBe('product_on_rate_card');
    }
    expect((await link(linked.body, null)).status).toBe(200);
    const free = await admin.raw('PATCH', `/catalog/products/${cable.id}`, { unit: 'lot' });
    expect(free.status).toBe(200);
  });

  it('a rate can cost more from a size up, and an item can wait for a floor', async () => {
    const opened = await open();
    const steps = [
      { fromWp: 7_000, costPaise: 17_800_00 },
      { fromWp: 15_000, costPaise: 22_700_00 },
    ];
    const costs = (own: typeof steps) => ({
      ...opened.rates,
      rateLines: opened.rates.rateLines.map((line) =>
        line.key === 'earthing' ? { ...line, costPaise: 8_500_00, steps: own } : line,
      ),
      jobItems: [
        ...opened.rates.jobItems,
        { rate: 'lifting', per: 'job' as const, qty: 1, fromFloor: 1 },
      ],
    });
    const wrong = await save(costs([...steps].reverse()), opened.version);
    expect(wrong.status).toBe(400);
    const at = opened.rates.rateLines.findIndex((line) => line.key === 'earthing');
    expect(wrong.body.fieldErrors).toHaveProperty([`rateLines.${at}.steps.1.fromWp`]);

    const saved = await save(costs(steps), opened.version);
    expect(saved.status).toBe(200);
    const again = await open();
    expect(again.rates.rateLines[at]?.steps).toEqual(steps);
    expect(again.rates.jobItems.at(-1)?.fromFloor).toBe(1);

    const lines = async (targetWp: number, floors: number) => {
      const preview = await admin.post<QuotationPreview>('/quotations/preview', {
        ...(await quoteInput(admin, { targetWp })),
        propertyId: null,
        floors,
      });
      return new Map(preview.lines.map((line) => [line.key, line.costPaise]));
    };
    const [small, middle, large] = await Promise.all([
      lines(3_000, 0),
      lines(8_000, 1),
      lines(20_000, 1),
    ]);
    expect([small, middle, large].map((quote) => quote.get('earthing'))).toEqual([
      8_500_00, 17_800_00, 22_700_00,
    ]);
    expect(small.has('lifting')).toBe(false);
    expect(middle.has('lifting')).toBe(true);
  });
});
