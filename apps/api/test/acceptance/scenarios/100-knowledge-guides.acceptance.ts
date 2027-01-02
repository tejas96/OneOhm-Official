import { randomUUID } from 'node:crypto';
import type {
  GuideCard,
  GuideDetail,
  KnowledgeHome,
  Page,
  SearchResult,
} from '@oneohm/api-contracts';
import { todayIn } from '@oneohm/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeDb, rows } from '../support/db';
import { Session } from '../support/http';
import { editOf, guideBody, published, step } from '../support/knowledge';
import { type OwnPerson, ownPerson, retire } from '../support/people';
import { CREWS, STAFF } from '../support/team';

// The Knowledge Centre: how-to guides written by managers, read by all staff.
const titles = (page: { items: GuideCard[] }) => page.items.map((guide) => guide.title);

describe('Knowledge guides', () => {
  let admin: Session;
  let sales: Session;
  let accounts: Session;
  const own: OwnPerson[] = [];

  beforeAll(async () => {
    admin = await Session.admin();
    sales = await Session.code(STAFF.sales.phone);
    accounts = await Session.code(STAFF.accounts.phone);
  });
  afterAll(async () => {
    await retire(admin, own);
    await closeDb();
  });

  const count = async (who: Session, key: string) =>
    (await who.get<KnowledgeHome>('/knowledge')).departments.find((dep) => dep.key === key)?.guides;

  it('a hidden guide is hidden everywhere', async () => {
    const open = await published(admin, 'Open finance guide', {
      department: 'finance',
      screen: 'finance',
    });
    const before = await count(sales, 'finance');
    const hidden = await published(admin, 'Secret margin guide', {
      department: 'finance',
      screen: 'finance',
      roleKeys: ['accounts'],
      pinned: true,
    });
    expect((await sales.raw('GET', `/knowledge/guides/${hidden.id}`)).status).toBe(404);
    expect(
      (await sales.raw('PUT', `/knowledge/guides/${hidden.id}/progress`, { helpful: true })).status,
    ).toBe(404);
    for (const path of ['', '?q=secret', '?department=finance', '?screen=finance'])
      expect(titles(await sales.get(`/knowledge/guides${path}`))).not.toContain(hidden.title);
    expect(await count(sales, 'finance')).toBe(before);
    const related = (await sales.get<GuideDetail>(`/knowledge/guides/${open.id}`)).related;
    expect(titles({ items: related })).not.toContain(hidden.title);
    expect(JSON.stringify(await sales.get('/knowledge'))).not.toContain(hidden.title);

    const found = (who: Session) =>
      who
        .get<SearchResult>('/search?q=secret%20margin')
        .then((result) => result.hits.filter((hit) => hit.type === 'guides').map((hit) => hit.id));
    expect(await found(sales)).toEqual([]);
    expect(await found(accounts)).toEqual([hidden.id]);

    // The people it is for do see it, and it starts their page.
    const home = await accounts.get<KnowledgeHome>('/knowledge');
    expect(titles({ items: home.startHere })).toContain(hidden.title);
    expect(titles({ items: home.recent as unknown as GuideCard[] })).toContain(hidden.title);
  });

  it('a reader cannot write', async () => {
    const guide = await published(admin, 'Readers only read');
    const tries = [
      await sales.raw('POST', '/knowledge/guides', guideBody('Mine')),
      await sales.raw('PUT', `/knowledge/guides/${guide.id}`, editOf(guide)),
      await sales.raw('POST', `/knowledge/guides/${guide.id}/status`, {
        status: 'archived',
        version: guide.version,
      }),
      await sales.raw('GET', '/knowledge/requests'),
      await sales.raw('GET', '/knowledge/guides?status=draft'),
      await sales.raw('POST', `/knowledge/requests/${randomUUID()}/done`),
    ];
    expect(tries.map((reply) => reply.status)).toEqual([403, 403, 403, 403, 403, 403]);
  });

  it('a partner gets nothing', async () => {
    const crew = await Session.code(CREWS.main.lead.phone);
    const guide = await published(admin, 'Not for partners');
    const tries = [
      await crew.raw('GET', '/knowledge'),
      await crew.raw('GET', '/knowledge/guides'),
      await crew.raw('GET', `/knowledge/guides/${guide.id}`),
      await crew.raw('POST', '/knowledge/requests', { text: 'How do I do this?' }),
    ];
    expect(tries.map((reply) => reply.status)).toEqual([403, 403, 403, 403]);
  });

  it('counts one read a day, on the Indian day', async () => {
    const guide = await published(admin, 'Read me thrice');
    await Promise.all([1, 2, 3].map(() => sales.get(`/knowledge/guides/${guide.id}`)));
    const again = await sales.get<GuideDetail>(`/knowledge/guides/${guide.id}`);
    expect(again.reads).toBe(1);
    const saved = await rows<{ day: string }>(
      'SELECT day::text FROM knowledge_reads WHERE guide_id = $1',
      [guide.id],
    );
    expect(saved).toEqual([{ day: todayIn() }]);
    await rows('UPDATE knowledge_reads SET day = day - 31 WHERE guide_id = $1', [guide.id]);
    const monthLater = await accounts.get<GuideDetail>(`/knowledge/guides/${guide.id}`);
    expect(monthLater.reads).toBe(1);
    const popular = (await sales.get<KnowledgeHome>('/knowledge')).popular.map((one) => one.reads);
    expect(popular.length).toBeGreaterThan(0);
    expect(popular).toEqual([...popular].sort((a, b) => b - a));
  });

  it('keeps ticks after an edit, and drops the tick of a removed step', async () => {
    const guide = await published(admin, 'Tick the steps', {
      steps: [step('First'), step('Second'), step('Third')],
    });
    const [a, b, c] = guide.steps;
    if (!a || !b || !c) throw new Error('Three steps expected.');
    await sales.put(`/knowledge/guides/${guide.id}/progress`, {
      doneStepIds: [b.id, c.id, randomUUID()],
    });
    await sales.put(`/knowledge/guides/${guide.id}/progress`, { helpful: true });
    await admin.put(`/knowledge/guides/${guide.id}`, editOf(guide, { steps: [b, a] }));
    const seen = await sales.get<GuideDetail>(`/knowledge/guides/${guide.id}`);
    expect(seen.steps.map((one) => one.title)).toEqual(['Second', 'First']);
    expect([seen.doneStepIds, seen.helpful]).toEqual([[b.id], true]);
    const other = await accounts.get<GuideDetail>(`/knowledge/guides/${guide.id}`);
    expect([other.doneStepIds, other.helpful]).toEqual([[], null]);
  });

  it('a request alerts the managers once, and can be closed', async () => {
    const asker = await ownPerson(admin, 'Asks Often (test)');
    own.push(asker);
    const person = await Session.code(asker.phone);
    const { id } = await person.post<{ id: string }>('/knowledge/requests', {
      text: 'How do I change a bank account?',
    });
    const alerts = await rows(
      "SELECT 1 FROM notifications WHERE kind = 'knowledge_requested' AND user_id = $1 AND body LIKE '%bank account%'",
      [admin.userId],
    );
    expect(alerts).toHaveLength(1);
    const open =
      await admin.get<{ id: string; text: string; askedByName: string }[]>('/knowledge/requests');
    expect(open.find((one) => one.id === id)).toMatchObject({
      text: 'How do I change a bank account?',
      askedByName: asker.name,
    });
    for (let more = 0; more < 4; more += 1)
      await person.post('/knowledge/requests', { text: `Another question ${more}` });
    const sixth = await person.raw('POST', '/knowledge/requests', { text: 'One too many' });
    expect(sixth.status).toBe(429);

    await admin.post(`/knowledge/requests/${id}/done`);
    expect((await admin.raw('POST', `/knowledge/requests/${id}/done`)).status).toBe(204);
    const left = await admin.get<{ id: string }[]>('/knowledge/requests');
    expect(left.some((one) => one.id === id)).toBe(false);
  });

  it('finds Hindi words inside the steps, but not the names of the fields', async () => {
    await published(admin, 'नई लीड बनाओ', { steps: [step('नाम लिखो'), step('सेव "दबाओ"')] });
    expect(titles(await sales.get(`/knowledge/guides?q=${encodeURIComponent('दबाओ')}`))).toEqual([
      'नई लीड बनाओ',
    ]);
    expect(titles(await sales.get('/knowledge/guides?q=pictureFileId'))).toEqual([]);
  });

  it('pages through a long list without a gap or a repeat', async () => {
    const all = await sales.get<Page<GuideCard>>('/knowledge/guides?limit=100');
    const seen: string[] = [];
    let cursor: string | null = '';
    while (cursor !== null) {
      const page: Page<GuideCard> = await sales.get(
        `/knowledge/guides?limit=3${cursor ? `&cursor=${cursor}` : ''}`,
      );
      seen.push(...page.items.map((guide) => guide.id));
      cursor = page.nextCursor;
    }
    expect(seen).toEqual(all.items.map((guide) => guide.id));
    expect(new Set(seen).size).toBe(all.total);
  });
});
