import type { QuotationDetail, RateCardSettings, RateCardValues } from '@oneohm/api-contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Session } from '../support/http';
import { sellProject } from '../support/sales';
import { advanceTo, project, surveyFacts, workTask } from '../support/tasks';

// The survey picks a structure from the rate card, so a kind the owner added stays itself;
// and a quotation keeps the margin of its size when the survey changes its price.
const NAME = 'Elevated 6x9 Feet (test)';

const marginBp = (quote: Pick<QuotationDetail, 'costing'>) => quote.costing?.build.marginBp;

describe('Survey structure and margin by size', () => {
  let admin: Session;
  let before: RateCardValues;

  const save = async (change: (card: RateCardValues) => RateCardValues) => {
    const card = await admin.get<RateCardSettings>('/settings/rate-card');
    const { status, body } = await admin.raw(
      'PUT',
      `/settings/rate-card?cardVersion=${card.version}`,
      change(card.rates),
    );
    expect(status, JSON.stringify(body)).toBe(200);
    return card.rates;
  };

  beforeAll(async () => {
    admin = await Session.admin();
    before = await save((card) => ({
      ...card,
      sites: {
        ...card.sites,
        elevated_6x9: {
          ...card.sites.rcc_elevated,
          name: NAME,
          label: NAME,
          perKw: { pricePaise: 900_000, costPaise: 700_000 },
        },
      },
      contingencyBp: 0,
      pricing: { mode: 'margin', marginBp: 2_000, steps: [{ fromWp: 3_000, marginBp: 1_500 }] },
    }));
  });
  afterAll(() => save((card) => ({ ...before, sites: { ...card.sites, ...before.sites } })));

  it('offers the added kind and prices the revision with it, at the accepted margin', async () => {
    const sale = await sellProject(admin, {
      name: 'Own Structure Customer (test)',
      targetWp: 3000,
      extra: { structureType: 'elevated_6x9' },
    });
    expect(marginBp(sale.quotation)).toBe(1_500);
    // The owner changes the margin after the customer said yes: the revision must not move to it.
    await save((card) => ({ ...card, pricing: { mode: 'margin', marginBp: 3_000 } }));

    const survey = await advanceTo(admin, sale.project.id, 'site_survey');
    const field = survey.captureFields.find((entry) => entry.key === 'structure_type');
    expect(field?.options).toContain(NAME);
    const facts = await surveyFacts(admin, await project(admin, sale.project.id), survey);
    await workTask(admin, survey, {
      facts: {
        ...facts,
        structure_type: NAME,
        dc_cable_meters: String(Number(facts.dc_cable_meters) * 12),
      },
    });
    const { budget } = await project(admin, sale.project.id);
    expect(budget.status).toBe('revision_needed');
    const revision = await admin.get<QuotationDetail>(`/quotations/${budget.revisionQuotationId}`);
    expect(revision.input.structureType).toBe('elevated_6x9');
    expect(marginBp(revision)).toBe(1_500);

    // The reports card corrects the same detail: the project's own structures, nothing else.
    const correct = (structure_type: string) =>
      admin.raw<{ fieldErrors?: Record<string, string> }>(
        'PUT',
        `/projects/${sale.project.id}/report-facts`,
        { facts: { structure_type } },
      );
    expect((await correct(NAME)).status).toBe(200);
    const refused = await correct('Bamboo');
    expect(refused.status).toBe(400);
    expect(refused.body.fieldErrors?.structure_type).toContain(NAME);
  });
});
