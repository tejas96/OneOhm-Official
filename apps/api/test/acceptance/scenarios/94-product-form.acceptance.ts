import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Product, QuotationDetail } from '@oneohm/api-contracts';
import { MIGRATIONS_FOLDER } from '@oneohm/database';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeDb, rows } from '../support/db';
import { fileForm } from '../support/files';
import { Session } from '../support/http';
import { migrateOverOldRows } from '../support/migration-check';
import {
  addProduct,
  goodsBody,
  inverterBody,
  panelBody,
  retireProducts,
} from '../support/products';
import { createQuotation, newCustomer, today } from '../support/sales';

interface Refusal {
  code: string;
  fieldErrors?: Record<string, string>;
}

// Settings → Products: what can never be right is refused, values of another category never
// stay, and the second of two people who save the same product is told so.
describe('The product form', () => {
  let admin: Session;
  const patch = (id: string, body: object) =>
    admin.raw<Product & Refusal>('PATCH', `/catalog/products/${id}`, body);
  const post = (body: object) => admin.raw<Product & Refusal>('POST', '/catalog/products', body);

  beforeAll(async () => {
    admin = await Session.admin();
  });
  afterAll(async () => {
    await retireProducts();
    await closeDb();
  });

  it('the migration gives every old inverter a type', async () => {
    const { entries } = JSON.parse(
      readFileSync(join(MIGRATIONS_FOLDER, 'meta/_journal.json'), 'utf8'),
    ) as { entries: { tag: string }[] };
    const tag = entries.find((entry) => entry.tag.endsWith('_product_form'))?.tag ?? '';
    const old = [
      ['INV-HYB-5K', 'Deye 5 kW', null],
      ['TATA- 5KW', 'TATA -5KW', null],
      ['OFF-3', 'Off-grid 3 kW', null],
      ['X-1', 'Any 3 kW', 'hybrid'],
    ] as const;
    const types = await migrateOverOldRows(
      tag,
      async (query) => {
        for (const [sku, name, technology] of old)
          await query(`INSERT INTO products (sku, name, brand, category, technology, price_paise, cost_paise, tax_rate_bp)
            VALUES ('${sku}', '${name}', 'Old', 'inverter', ${technology ? `'${technology}'` : 'null'}, 1, 0, 500)`);
      },
      (query) =>
        query<{ sku: string; technology: string; version: number }>(
          "SELECT sku, technology, version FROM products WHERE brand = 'Old' ORDER BY sku",
        ),
    );
    expect(types).toEqual([
      { sku: 'INV-HYB-5K', technology: 'Hybrid', version: 1 },
      { sku: 'OFF-3', technology: 'Off-grid', version: 1 },
      { sku: 'TATA- 5KW', technology: 'On-grid', version: 1 },
      { sku: 'X-1', technology: 'Hybrid', version: 1 },
    ]);
  });

  it('clears the boxes of the old category', async () => {
    const panel = await addProduct(admin, panelBody());
    const changed = await patch(panel.id, { category: 'cable', unit: 'm' });
    expect(changed.status).toBe(200);
    expect(changed.body).toMatchObject({
      category: 'cable',
      unit: 'm',
      wattageWp: null,
      minWattageWp: null,
      maxWattageWp: null,
      technology: null,
      efficiencyBp: null,
      warrantyYears: null,
      performanceWarrantyYears: null,
      dcr: false,
    });
  });

  it('clears shared boxes when the category changes', async () => {
    const inverter = await addProduct(admin, inverterBody());
    const changed = await patch(inverter.id, { category: 'panel', wattageWp: 550, dcr: false });
    expect(changed.status).toBe(200);
    expect(changed.body).toMatchObject({
      technology: null,
      efficiencyBp: null,
      warrantyYears: null,
      ratedW: null,
      phase: null,
    });
  });

  it('refuses a panel technology as an inverter type', async () => {
    const refused = await post(inverterBody({ technology: 'TOPCon' }));
    expect(refused.status).toBe(400);
    expect(refused.body.fieldErrors).toHaveProperty('technology');
  });

  it('names every missing box together', async () => {
    const refused = await post(inverterBody({ ratedW: null, phase: null, technology: null }));
    expect(refused.status).toBe(400);
    expect(Object.keys(refused.body.fieldErrors ?? {}).sort()).toEqual([
      'phase',
      'ratedW',
      'technology',
    ]);
  });

  it('refuses a service: the rate card prices it', async () => {
    const refused = await post(goodsBody('transport', 'nos'));
    expect(refused.status).toBe(400);
    expect(refused.body.fieldErrors).toHaveProperty('category');
  });

  it('refuses a warranty of 0 years', async () => {
    const refused = await post(inverterBody({ warrantyYears: 0 }));
    expect(refused.status).toBe(400);
    expect(refused.body.fieldErrors).toHaveProperty('warrantyYears');
  });

  it('saves only a cost on an imported inverter', async () => {
    const imported = await addProduct(
      admin,
      inverterBody({ technology: 'On-grid', efficiencyBp: null, warrantyYears: null }),
    );
    const saved = await patch(imported.id, { costPaise: 20_000_00, version: imported.version });
    expect(saved.status).toBe(200);
    expect(saved.body).toMatchObject({ costPaise: 20_000_00, technology: 'On-grid' });
  });

  it('the second save of the same product is refused', async () => {
    const opened = await addProduct(admin, inverterBody());
    const first = await patch(opened.id, { pricePaise: 11_111_00, version: opened.version });
    expect(first.status).toBe(200);
    expect(first.body.version).toBe((opened.version ?? 0) + 1);
    const second = await patch(opened.id, { pricePaise: 12_720_00, version: opened.version });
    expect(second.status).toBe(409);
    expect(second.body.code).toBe('stale');
    const [now] = await rows<{ price: string }>(
      'SELECT price_paise::text AS price FROM products WHERE id = $1',
      [opened.id],
    );
    expect(now?.price).toBe('1111100');
  });

  it('an old tab still saves, and keeps the type', async () => {
    const { id, datasheet, version, capacityWh, ...old } = await addProduct(admin, inverterBody());
    const saved = await patch(id, { ...old, technology: null, pricePaise: 81_000_00 });
    expect(saved.status).toBe(200);
    expect(saved.body).toMatchObject({ pricePaise: 81_000_00, technology: 'Hybrid' });
  });

  it('an incomplete product can still be archived', async () => {
    const product = await addProduct(admin, inverterBody());
    await rows('UPDATE products SET technology = NULL, phase = NULL WHERE id = $1', [product.id]);
    expect((await patch(product.id, { active: false })).status).toBe(200);
    expect((await patch(product.id, { active: true })).status).toBe(400);
  });

  it('a product without a price cannot go on sale', async () => {
    const product = await addProduct(admin, inverterBody({ active: false, pricePaise: 0 }));
    const refused = await patch(product.id, { active: true });
    expect(refused.status).toBe(400);
    expect(refused.body.fieldErrors).toHaveProperty('pricePaise');
  });

  it('an archived panel cannot lose its wattage', async () => {
    const panel = await addProduct(admin, panelBody());
    const refused = await patch(panel.id, {
      active: false,
      wattageWp: null,
      minWattageWp: null,
      maxWattageWp: null,
    });
    expect(refused.status).toBe(400);
    expect(refused.body.fieldErrors).toHaveProperty('wattageWp');
  });

  it('a datasheet upload does not make the open form stale', async () => {
    const opened = await addProduct(admin, inverterBody());
    await admin.post(`/catalog/products/${opened.id}/datasheet`, await fileForm('document', {}));
    const saved = await patch(opened.id, { costPaise: 70_000_00, version: opened.version });
    expect(saved.status).toBe(200);
    expect(saved.body.datasheet).not.toBeNull();
  });

  it('a used product keeps its category; an unused one can change it', async () => {
    const cable = { category: 'cable', unit: 'm' };
    const quoted = await addProduct(admin, panelBody());
    const customer = await newCustomer(admin, { name: 'Product Form (test)' });
    await createQuotation(admin, customer, { extra: { panelProductId: quoted.id } });

    const stocked = await addProduct(admin, goodsBody('other', 'm'));
    const [store] = await admin.get<{ id: string }[]>('/inventory/locations');
    await admin.post('/inventory/stock/adjustments', {
      productId: stocked.id,
      locationId: store?.id,
      quantity: 5,
      reason: 'Counted (test)',
    });

    const ordered = await addProduct(admin, goodsBody('other', 'm'));
    const vendor = await admin.post<{ id: string }>('/inventory/vendors', {
      name: `Form Vendor ${Date.now()} (test)`,
      gstin: null,
      contactName: null,
      phone: '',
      email: '',
      address: null,
      paymentTermsDays: 30,
    });
    await admin.post('/inventory/purchase-orders', {
      vendorId: vendor.id,
      projectId: null,
      orderDate: today(),
      expectedOn: null,
      lines: [
        {
          productId: ordered.id,
          description: ordered.name,
          unit: 'm',
          quantity: 10,
          ratePaise: 5_000,
          taxRateBp: 1_800,
        },
      ],
    });

    for (const used of [quoted, stocked, ordered]) {
      const refused = await patch(used.id, cable);
      expect(refused.status, used.name).toBe(400);
      expect(refused.body.fieldErrors).toHaveProperty('category');
    }
    const free = await addProduct(admin, goodsBody('other', 'm'));
    expect((await patch(free.id, cable)).status).toBe(200);
  });

  it('a later change never alters what a saved quotation says of its panel', async () => {
    const panel = await addProduct(admin, panelBody());
    const customer = await newCustomer(admin, { name: 'Kept Paper Customer (test)' });
    const extra = { panelProductId: panel.id };
    const before = await createQuotation(admin, customer, { extra });
    await admin.post(`/quotations/${before.id}/send`);

    const change = { name: 'Another panel (test)', wattageWp: 640, warrantyYears: 5 };
    const range = { minWattageWp: 630, maxWattageWp: 650 };
    expect((await patch(panel.id, { ...change, ...range })).status).toBe(200);

    const after = await admin.get<QuotationDetail>(`/quotations/${before.id}`);
    expect(after.productNames?.[panel.id]).toBe(`${panel.brand} ${panel.name}`);
    const [kept] = await rows<{ products: Record<string, unknown>[] }>(
      "SELECT snapshot->'products' AS products FROM quotations WHERE id = $1",
      [before.id],
    );
    expect(kept?.products[0]).toMatchObject({ id: panel.id, wattageWp: 550, warrantyYears: 12 });
    // Its paper still renders from what was kept.
    const paper = await admin.raw('GET', `/quotations/${before.id}/pdf`);
    expect(paper.status).toBe(200);
  });
});
