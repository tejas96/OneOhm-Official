import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Product, ProfitabilityReport, ProjectChangeImpact } from '@oneohm/api-contracts';
import { MIGRATIONS_FOLDER } from '@oneohm/database';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeDb, rows } from '../support/db';
import { Session } from '../support/http';
import { addProduct, panelBody, retireProducts } from '../support/products';
import { type Sale, sellProject, today } from '../support/sales';
import { advanceTo, project, surveyFacts, workTask } from '../support/tasks';

// PRD 3.5 and 3.9: a change in the catalog never alters what was quoted, also for quotations
// saved before they kept their products, and for those moved from the old app.
describe('Quotations from before a change in the catalog', () => {
  let admin: Session;
  let panel: Product;
  const LATER = { wattageWp: 700, minWattageWp: 690, maxWattageWp: 710, warrantyYears: 5 };

  const sell = async (name: string) => {
    panel = await addProduct(admin, panelBody());
    return sellProject(admin, { name, targetWp: 3000, extra: { panelProductId: panel.id } });
  };
  const changeCatalog = async (change: object) =>
    expect((await admin.raw('PATCH', `/catalog/products/${panel.id}`, change)).status).toBe(200);
  const survey = async (sale: Sale) => {
    const task = await advanceTo(admin, sale.project.id, 'site_survey');
    const facts = await surveyFacts(admin, await project(admin, sale.project.id), task);
    await workTask(admin, task, { facts });
    return project(admin, sale.project.id);
  };
  /** The same system with one more line on it. */
  const addLine = (sale: Sale) => {
    const { input } = sale.quotation;
    return admin.raw('POST', `/projects/${sale.project.id}/changes/preview`, {
      targetWp: input.targetWp,
      panelProductId: input.panelProductId,
      inverters: input.inverters,
      batteryProductId: null,
      structureType: input.structureType,
      extras: [
        {
          kind: 'charge',
          description: 'Extra work (test)',
          quantity: 1,
          unit: 'job',
          unitPricePaise: 100_000,
          unitCostPaise: 50_000,
          reason: 'The customer asked for it',
        },
      ],
      reason: 'The customer asked for it',
    });
  };

  beforeAll(async () => {
    admin = await Session.admin();
  });
  afterAll(async () => {
    await retireProducts();
    await closeDb();
  });

  it('a survey and a scope change keep the panel that was sold', async () => {
    const sale = await sell('Kept Panel Customer (test)');
    await changeCatalog(LATER);

    const change = (await addLine(sale)).body as ProjectChangeImpact;
    expect(change.scope.after.moduleCount).toBe(sale.quotation.totals.moduleCount);
    expect(change.scope.after.capacityWp).toBe(sale.quotation.totals.capacityWp);
    expect(change.kinds).toEqual(['extra_lines']);

    const after = await survey(sale);
    expect(after.budget.status).toBe('locked');
    // Only the cable moves; one panel less (3,000 ÷ 700) would be about 7 %.
    expect(Math.abs(after.budget.varianceBp ?? 0)).toBeLessThan(100);
  });

  it('one saved without its products gets them, with the panel as it was quoted', async () => {
    const sale = await sell('Older Quotation Customer (test)');
    await rows("UPDATE quotations SET snapshot = snapshot - 'products' WHERE id = $1", [
      sale.quotation.id,
    ]);
    await changeCatalog(LATER);
    const keep = readFileSync(join(MIGRATIONS_FOLDER, '0122_quotation_products.sql'), 'utf8');
    await rows(keep);
    const kept = async () =>
      (
        await rows<{ products: { id: string; wattageWp: number | null }[] }>(
          "SELECT snapshot->'products' AS products FROM quotations WHERE id = $1",
          [sale.quotation.id],
        )
      )[0]?.products ?? [];
    const first = await kept();
    // The panel and the inverter; 700 Wp today was 550 Wp when it was quoted.
    expect(first).toHaveLength(2);
    expect(first.find(({ id }) => id === panel.id)).toMatchObject({
      wattageWp: 550,
      minWattageWp: null,
      maxWattageWp: null,
    });
    // Running it again leaves what is kept alone.
    await changeCatalog({ ...LATER, wattageWp: 705 });
    await rows(keep);
    expect(await kept()).toEqual(first);
  });

  it('one moved from the old app keeps its price, and stops no report', async () => {
    const sale = await sell('Old App Customer (test)');
    await rows(
      `UPDATE quotations SET snapshot = '{"legacy": {"source": "old app"}}'::jsonb WHERE id = $1`,
      [sale.quotation.id],
    );
    const range = `from=${today()}&to=${today()}`;
    const report = await admin.get<ProfitabilityReport>(`/business-reports/profitability?${range}`);
    expect(report.byProject.some((row) => row.projectId === sale.project.id)).toBe(true);

    const refused = await addLine(sale);
    expect(refused.status).toBe(409);
    expect(refused.body).toMatchObject({ code: 'no_saved_rates' });

    const after = await survey(sale);
    expect(after.budget.status).toBe('locked');
    expect(after.budget.varianceBp).toBe(0);
    expect(after.quotation.totalPaise).toBe(sale.quotation.totalPaise);
  });
});
