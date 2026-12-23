import type { LeadDetail, LeadPage } from '@oneohm/api-contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeDb, rows } from '../support/db';
import { Session } from '../support/http';
import { addDays, newCustomer, today, uniquePhone } from '../support/sales';
import { openChat } from '../support/send';
import { setVisit, visitsOf } from '../support/visits';

// One lead has one next follow-up. A site survey takes it over, and always gives it back:
// an open lead must never be left with no day, or it drops out of the follow-up list.
describe('Lead: the site survey and the next follow-up', () => {
  const tag = `Survey ${Date.now()}`;
  let admin: Session;

  const newLead = async (name: string) => {
    const made = await admin.post<{ id: string }>('/leads', {
      name: `${tag} ${name}`,
      phone: uniquePhone(),
      city: 'Sangli',
      subsidyCategory: 'individual',
      nextActionOn: addDays(today(), 5),
      nextActionNote: 'Tell the price',
    });
    return made.id;
  };
  const read = (id: string) => admin.get<LeadDetail>(`/leads/${id}`);
  const book = async (leadId: string) => {
    const [day] = (await visitsOf(admin, { leadId })).freeDays.filter((one) => one > today());
    return setVisit(admin, { leadId, day: day ?? '', slot: 'morning' });
  };
  /** The day of the visit comes, as time would bring it. */
  const comeToday = async (leadId: string, visitId: string) => {
    await rows('update visits set day = $1 where id = $2 returning id', [today(), visitId]);
    await rows('update leads set next_action_on = $1 where id = $2 returning id', [
      today(),
      leadId,
    ]);
  };
  const log = (id: string, kind: string, note: string) =>
    admin.post(`/leads/${id}/activities`, { kind, note });
  const statusOf = async (leadId: string) =>
    (await visitsOf(admin, { leadId })).visits[0]?.status ?? null;

  beforeAll(async () => {
    admin = await Session.admin();
  });
  afterAll(closeDb);

  it('booking moves the stage and puts the visit day in the follow-up', async () => {
    const id = await newLead('booked');
    const visit = await book(id);
    expect(await read(id)).toMatchObject({
      stage: 'survey_scheduled',
      nextActionOn: visit.day,
      nextActionNote: 'Site survey (morning)',
    });
  });

  it('a cancelled survey asks the owner to book again today, and the stage can still be moved', async () => {
    const id = await newLead('cancelled');
    const visit = await book(id);
    await admin.post(`/visits/${visit.id}/cancel`, {});
    expect(await read(id)).toMatchObject({
      stage: 'new',
      nextActionOn: today(),
      nextActionTime: null,
      nextActionNote: 'Site visit cancelled — book a new time',
    });
    const list = await admin.get<LeadPage>(
      `/lists/leads?filter=today&q=${encodeURIComponent(`${tag} cancelled`)}`,
    );
    expect(list.items.map((lead) => lead.id)).toEqual([id]);
    await admin.patch(`/leads/${id}`, { stepKey: 'contacted' });
    expect((await read(id)).stage).toBe('contacted');
  });

  it('a survey cancelled on a quoted lead does not stay as its follow-up', async () => {
    const id = await newLead('quoted');
    await admin.patch(`/leads/${id}`, { stepKey: 'quoted' });
    const visit = await book(id);
    await admin.post(`/visits/${visit.id}/cancel`, {});
    expect(await read(id)).toMatchObject({
      stage: 'quoted',
      nextActionOn: today(),
      nextActionNote: 'Site visit cancelled — book a new time',
    });
  });

  it('a follow-up someone set by hand after the booking is left alone', async () => {
    const id = await newLead('by hand');
    const visit = await book(id);
    const plan = { nextActionOn: addDays(today(), 9), nextActionNote: 'Ask about the loan' };
    await admin.patch(`/leads/${id}`, plan);
    await admin.post(`/visits/${visit.id}/cancel`, {});
    expect(await read(id)).toMatchObject({ stage: 'new', ...plan });
  });

  it('a visit logged on the day of the survey marks the survey done, and the quotation is next', async () => {
    const id = await newLead('went');
    const visit = await book(id);
    await log(id, 'visit', 'Passed by, nobody home');
    expect(await statusOf(id)).toBe('confirmed');
    await comeToday(id, visit.id);
    await log(id, 'call', 'Coming at ten');
    expect(await statusOf(id)).toBe('confirmed');
    await log(id, 'visit', 'Roof is good, 5 kW fits');
    expect(await statusOf(id)).toBe('done');
    const lead = await read(id);
    expect(lead).toMatchObject({
      nextActionOn: today(),
      nextActionNote: 'Send the quotation — site visit done',
    });
    // Said once, as a visit, not as a WhatsApp message nobody sent.
    expect(lead.activities.filter((one) => one.kind === 'whatsapp')).toEqual([]);
    expect(lead.activities.filter((one) => /^Site survey: .* done$/.test(one.note))).toHaveLength(
      1,
    );
  });

  it('the follow-up set together with that visit is kept', async () => {
    const id = await newLead('went and planned');
    const visit = await book(id);
    await comeToday(id, visit.id);
    const plan = { nextActionOn: addDays(today(), 2), nextActionNote: 'Father decides' };
    await admin.patch(`/leads/${id}`, plan);
    await log(id, 'visit', 'Measured the roof');
    expect(await statusOf(id)).toBe('done');
    expect(await read(id)).toMatchObject(plan);
  });

  it('a day set without words keeps its day and says the quotation is next', async () => {
    const id = await newLead('went, day only');
    const visit = await book(id);
    await comeToday(id, visit.id);
    const day = { nextActionOn: addDays(today(), 1), nextActionTime: '15:00' };
    await admin.patch(`/leads/${id}`, { ...day, nextActionNote: null });
    await log(id, 'visit', 'Measured the roof');
    expect(await read(id)).toMatchObject({
      ...day,
      nextActionNote: 'Send the quotation — site visit done',
    });
  });

  it('says whether a cancel reaches the customer on WhatsApp: only while the chat is open', async () => {
    const customer = await newCustomer(admin, { name: `${tag} chat` });
    const scope = { leadId: customer.leadId };
    expect((await visitsOf(admin, scope)).chatOpen).toBe(false);
    await openChat(customer.phone, customer.customerId);
    expect((await visitsOf(admin, scope)).chatOpen).toBe(true);
  });
});
