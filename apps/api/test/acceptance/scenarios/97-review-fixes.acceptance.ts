import type { Lead, PhoneMatch, ProjectDetail, QuotationDetail } from '@oneohm/api-contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeDb, rows } from '../support/db';
import { Session } from '../support/http';
import { createQuotation, newCustomer, sellProject, today, uniquePhone } from '../support/sales';
import { advanceTo, project, surveyFacts, workTask } from '../support/tasks';
import { personByPhone, RESELLERS, STAFF } from '../support/team';

type Failure = { code: string; message: string };

// What the reviewers of the audit fixes found: each one is a dead end or a leak that must
// not come back.
describe('Review fixes', () => {
  let admin: Session;

  beforeAll(async () => {
    admin = await Session.admin();
  });
  afterAll(closeDb);

  it('a survey revision whose price ended is made again, and the project follows it', async () => {
    const sale = await sellProject(admin, {
      name: 'Ended Revision Customer (test)',
      targetWp: 3000,
    });
    const survey = await advanceTo(admin, sale.project.id, 'site_survey');
    const base = await surveyFacts(admin, await project(admin, sale.project.id), survey);
    await workTask(admin, survey, {
      facts: {
        dc_cable_meters: String(Number(base.dc_cable_meters) * 8),
        ac_cable_meters: String(Number(base.ac_cable_meters) * 8),
      },
    });
    const waiting = await project(admin, sale.project.id);
    const old = waiting.budget.revisionQuotationId ?? '';
    await rows("UPDATE quotations SET valid_until = '2026-01-31' WHERE id = $1", [old]);
    expect((await admin.raw('POST', `/quotations/${old}/send`)).status).toBe(409);

    const ended = await admin.get<QuotationDetail>(`/quotations/${old}`);
    const next = await admin.post<QuotationDetail>('/quotations', ended.input);
    const moved = await admin.get<ProjectDetail>(`/projects/${sale.project.id}`);
    expect(moved.budget.revisionQuotationId).toBe(next.id);

    await admin.post(`/quotations/${next.id}/send`);
    await admin.post(`/quotations/${next.id}/accept`);
    const done = await admin.get<ProjectDetail>(`/projects/${sale.project.id}`);
    expect(done.budget.status).toBe('revised');
    expect(done.quotation.id).toBe(next.id);
  });

  it('an accepted quotation the customer backs out of is not a won lead any more', async () => {
    const customer = await newCustomer(admin, { name: 'Backed Out Customer (test)' });
    const quote = await createQuotation(admin, customer);
    await admin.post(`/quotations/${quote.id}/send`);
    await admin.post(`/quotations/${quote.id}/accept`);
    const lead = () => admin.get<Lead>(`/leads/${customer.leadId}`);
    expect((await lead()).stage).toBe('won');
    await admin.post(`/quotations/${quote.id}/reject`, { reason: 'Changed their mind (test)' });
    expect(await lead()).toMatchObject({ stage: 'quoted', nextActionNote: null });
  });

  it('HR changes how a crew member signs in, never someone with money rights', async () => {
    const hr = await Session.code(STAFF.hr.phone);
    const change = async (phone: string) => {
      const person = await personByPhone(admin, phone);
      const employeeCode = `T${String(Date.now()).slice(-6)}`;
      return (await hr.raw<Failure>('PATCH', `/people/${person?.id}`, { employeeCode })).status;
    };
    expect(await change(STAFF.store.phone)).toBe(200);
    expect(await change(STAFF.accounts.phone)).toBe(403);
  });

  it('a reseller typing a number is not told whose open lead it is', async () => {
    const phone = uniquePhone();
    const lead = { name: 'Private Lead (test)', phone, city: 'Sangli', source: 'manual' };
    await admin.post('/leads', { ...lead, nextActionOn: today() });
    const reseller = await Session.code(RESELLERS.first.phone);
    const path = `/lead-match?phone=${encodeURIComponent(phone)}`;
    expect((await admin.get<PhoneMatch>(path)).openLead?.name).toBe(lead.name);
    expect(await reseller.get<PhoneMatch>(path)).toEqual({ openLead: null, customer: null });
    const refused = await reseller.raw<Failure>('POST', '/leads', {
      ...lead,
      name: 'Mine (test)',
      nextActionOn: today(),
    });
    expect(refused.status).toBe(409);
    expect(refused.body.code).toBe('duplicate_lead');
    expect(refused.body.message).not.toContain(lead.name);
  });
});
