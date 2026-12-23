import type { LeadPage } from '@oneohm/api-contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeDb, rows } from '../support/db';
import { Session } from '../support/http';
import { addDays, today, uniquePhone } from '../support/sales';
import { staffEmail, TEAM_PASSWORD } from '../support/team';

// The follow-up list is the day's work: today's calls first, however many old ones wait.
describe('Lead follow-ups', () => {
  const tag = `Follow ${Date.now()}`;
  let sales: Session;
  const ids: Record<string, string> = {};

  /** A lead whose follow-up is `days` from today; past days are set as time would. */
  const make = async (name: string, days: number, time?: string) => {
    const made = await sales.post<{ id: string }>('/leads', {
      name: `${tag} ${name}`,
      phone: uniquePhone(),
      city: 'Sangli',
      subsidyCategory: 'individual',
      nextActionOn: days < 0 ? today() : addDays(today(), days),
      ...(time ? { nextActionTime: time } : {}),
    });
    ids[name] = made.id;
    if (days < 0)
      await rows('update leads set next_action_on = $1 where id = $2 returning id', [
        addDays(today(), days),
        made.id,
      ]);
  };
  const page = (filter: string) =>
    sales.get<LeadPage>(`/lists/leads?filter=${filter}&q=${encodeURIComponent(tag)}`);
  const names = (list: LeadPage) => list.items.map((lead) => lead.name.replace(`${tag} `, ''));

  beforeAll(async () => {
    sales = await Session.password(staffEmail('sales'), TEAM_PASSWORD);
    await make('old miss', -90);
    await make('ahead', 3);
    await make('yesterday', -1);
    await make('today any time', 0);
    await make('today at 11', 0, '11:00');
    await make('try again', 0);
    await rows(
      `update leads set stage = 'lost', lost_reason_key = 'postponed', revisit_on = $1
        where id = $2 returning id`,
      [addDays(today(), -2), ids['try again']],
    );
  });
  afterAll(closeDb);

  it("lists today's first, then the newest misses, then the days ahead", async () => {
    const open = names(await page('open'));
    expect(open[0]).toBe('today at 11');
    expect(open.slice(1, 3).sort()).toEqual(['today any time', 'try again']);
    expect(open.slice(3)).toEqual(['yesterday', 'old miss', 'ahead']);
  });

  it('shows only the calls of today under Today, and today with the misses under due', async () => {
    const todays = await page('today');
    expect(names(todays).sort()).toEqual(['today any time', 'today at 11', 'try again']);
    expect(todays).toMatchObject({ total: 3, dueToday: 3, overdue: 0 });
    const due = await page('due');
    expect(names(due)).not.toContain('ahead');
    expect(due).toMatchObject({ total: 5, dueToday: 3, overdue: 2 });
  });

  it('takes a lead off today once the call moves the follow-up on', async () => {
    const id = ids['today any time'] ?? '';
    await sales.patch(`/leads/${id}`, { nextActionOn: addDays(today(), 1) });
    await sales.post(`/leads/${id}/activities`, { kind: 'call', note: 'Will decide on Friday' });
    expect(names(await page('today'))).not.toContain('today any time');
    expect(names(await page('open')).slice(-2)).toEqual(['today any time', 'ahead']);
  });

  it('answers calmly when Google cannot be asked for an address', async () => {
    const session = '3519edfe-0f75-4a30-bfe4-7cbd89340b2c';
    const short = await sales.raw('POST', '/maps/address-search', { q: 'ab', session });
    expect(short.status).toBe(400);
    const badId = await sales.raw('GET', `/maps/addresses/..%2Fsecret?session=${session}`);
    expect(badId.status).toBeGreaterThanOrEqual(400);
  });
});
