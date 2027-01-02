import { randomUUID } from 'node:crypto';
import type { GuideCard, GuideDetail, Page } from '@oneohm/api-contracts';
import { beforeAll, describe, expect, it } from 'vitest';
import { Session } from '../support/http';
import { editOf, guideBody, published, step } from '../support/knowledge';
import { uniquePhone } from '../support/sales';
import { STAFF } from '../support/team';

// The Knowledge Centre: a manager writes, publishes and archives guides.
interface Refusal {
  code?: string;
  fieldErrors?: Record<string, string>;
}

const titles = (page: { items: GuideCard[] }) => page.items.map((guide) => guide.title);

describe('Knowledge guides: writing', () => {
  let admin: Session;
  let sales: Session;

  beforeAll(async () => {
    admin = await Session.admin();
    sales = await Session.code(STAFF.sales.phone);
  });

  it('a manager writes, publishes and a reader sees it', async () => {
    const draft = await admin.post<GuideDetail>('/knowledge/guides', guideBody('Write and read'));
    expect(draft).toMatchObject({ status: 'draft', version: 1, stepCount: 2, readMinutes: 1 });
    expect((await sales.raw('GET', `/knowledge/guides/${draft.id}`)).status).toBe(404);
    expect(titles(await sales.get('/knowledge/guides?q=write+read'))).toEqual([]);

    await admin.post(`/knowledge/guides/${draft.id}/status`, { status: 'published', version: 1 });
    const seen = await sales.get<GuideDetail>(`/knowledge/guides/${draft.id}`);
    expect(seen.steps.map((one) => one.title)).toEqual(['Open the screen', 'Press the button']);
    expect(seen.updatedByName).toBe(admin.name);
    expect(titles(await sales.get('/knowledge/guides?q=write+read'))).toEqual(['Write and read']);
  });

  it('refuses to publish one step, and keeps a live guide whole', async () => {
    const draft = await admin.post<GuideDetail>(
      '/knowledge/guides',
      guideBody('One step only', { steps: [step('Only one')], summary: '' }),
    );
    const refused = await admin.raw<Refusal>('POST', `/knowledge/guides/${draft.id}/status`, {
      status: 'published',
      version: 1,
    });
    expect(refused.status).toBe(400);
    expect(Object.keys(refused.body.fieldErrors ?? {}).sort()).toEqual(['steps', 'summary']);

    const live = await published(admin, 'Stays whole');
    const cut = await admin.raw<Refusal>(
      'PUT',
      `/knowledge/guides/${live.id}`,
      editOf(live, { steps: live.steps.slice(0, 1) }),
    );
    expect(cut.status).toBe(400);
    expect(cut.body.fieldErrors).toHaveProperty('steps');
    expect((await sales.get<GuideDetail>(`/knowledge/guides/${live.id}`)).steps).toHaveLength(2);
  });

  it('refuses a stale save and a stale publish', async () => {
    const guide = await admin.post<GuideDetail>('/knowledge/guides', guideBody('Two editors'));
    const first = await admin.put<GuideDetail>(
      `/knowledge/guides/${guide.id}`,
      editOf(guide, { title: 'Two editors, first' }),
    );
    expect(first.version).toBe(2);
    const second = await admin.raw<Refusal>(
      'PUT',
      `/knowledge/guides/${guide.id}`,
      editOf(guide, { title: 'Two editors, second' }),
    );
    expect([second.status, second.body.code]).toEqual([409, 'stale']);
    const publish = await admin.raw<Refusal>('POST', `/knowledge/guides/${guide.id}/status`, {
      status: 'published',
      version: 1,
    });
    expect([publish.status, publish.body.code]).toEqual([409, 'stale']);
    const now = await admin.get<GuideDetail>(`/knowledge/guides/${guide.id}`);
    expect([now.title, now.status]).toEqual(['Two editors, first', 'draft']);
  });

  it('refuses what does not exist and what is too long', async () => {
    const tries: [string, Record<string, unknown>][] = [
      ['roleKeys', { roleKeys: ['no_such_role'] }],
      ['roleKeys', { roleKeys: ['ic_partner'] }],
      ['videoFileId', { videoFileId: randomUUID() }],
      ['fileIds', { fileIds: [randomUUID()] }],
      ['steps', { steps: [step('A', { pictureFileId: randomUUID() })] }],
      ['title', { title: 'x'.repeat(121) }],
      ['summary', { summary: 'x'.repeat(301) }],
      ['steps.0.body', { steps: [step('A', { body: 'x'.repeat(2001) })] }],
      ['steps', { steps: Array.from({ length: 31 }, () => step('A')) }],
      ['fileIds', { fileIds: Array.from({ length: 21 }, () => randomUUID()) }],
    ];
    for (const [field, more] of tries) {
      const reply = await admin.raw<Refusal>(
        'POST',
        '/knowledge/guides',
        guideBody('Refused guide', more),
      );
      expect([field, reply.status]).toEqual([field, 400]);
      expect(Object.keys(reply.body.fieldErrors ?? {})).toContain(field);
    }
    const twin = step('Same id');
    const twins = await admin.raw(
      'POST',
      '/knowledge/guides',
      guideBody('T', { steps: [twin, twin] }),
    );
    expect(twins.status).toBe(400);
    const saved = await admin.get<Page<GuideCard>>('/knowledge/guides?status=draft&q=refused');
    expect(saved.total).toBe(0);
  });

  it('an archived guide is gone for readers; a manager can bring it back as a draft', async () => {
    const guide = await published(admin, 'Old way of working');
    const archived = await admin.post<GuideDetail>(`/knowledge/guides/${guide.id}/status`, {
      status: 'archived',
      version: guide.version,
    });
    expect((await sales.raw('GET', `/knowledge/guides/${guide.id}`)).status).toBe(404);
    const back = await admin.post<GuideDetail>(`/knowledge/guides/${guide.id}/status`, {
      status: 'draft',
      version: archived.version,
    });
    expect(back.status).toBe('draft');
    expect((await sales.raw('GET', `/knowledge/guides/${guide.id}`)).status).toBe(404);
  });

  it('someone who may only write guides can pick the roles that see one', async () => {
    const phone = uniquePhone();
    const role = await admin.post<{ id: string }>('/roles', {
      name: `Guide Writer ${phone} (test)`,
      kind: 'staff',
      capabilities: ['knowledge.manage'],
    });
    await admin.post('/people', {
      fullName: 'Guide Writer (test)',
      phone,
      email: null,
      roleIds: [role.id],
    });
    const writer = await Session.code(phone);
    const roles = await writer.get<{ key: string }[]>('/roles');
    expect(roles.map((one) => one.key)).toContain('sales');
    const guide = await published(writer, 'Only sales read this', { roleKeys: ['sales'] });
    expect((await sales.raw('GET', `/knowledge/guides/${guide.id}`)).status).toBe(200);
    expect((await writer.raw('GET', '/people')).status).toBe(403);
  });
});
