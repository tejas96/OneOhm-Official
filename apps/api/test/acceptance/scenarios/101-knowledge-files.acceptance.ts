import type { GuideDetail, KnowledgeFile, KnowledgeHome, ListedFile } from '@oneohm/api-contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeDb, rows } from '../support/db';
import { testPdf, testPhoto } from '../support/files';
import { Session } from '../support/http';
import { editOf, guideBody, knowledgeForm, published, step, testVideo } from '../support/knowledge';
import { CREWS, STAFF } from '../support/team';

// Files and videos of the Knowledge Centre: who may open which one, and what is accepted.
describe('Knowledge files', () => {
  let admin: Session;
  let sales: Session;
  let accounts: Session;

  beforeAll(async () => {
    admin = await Session.admin();
    sales = await Session.code(STAFF.sales.phone);
    accounts = await Session.code(STAFF.accounts.phone);
  });
  afterAll(closeDb);

  const add = (bytes: Buffer, name: string, fields: Record<string, string> = {}) =>
    admin.post<KnowledgeFile>('/knowledge/files', knowledgeForm(bytes, name, fields));
  const alone = { standalone: 'true', department: 'sales' };
  const open = async (who: Session, id: string) =>
    (await who.download(`/knowledge/files/${id}/content`)).status;
  const listed = async (who: Session, path = '') =>
    (await who.get<ListedFile[]>(`/knowledge/files${path}`)).map((file) => file.id);

  it('uploads a PDF and a reader opens it, with its Hindi name kept', async () => {
    const pdf = await testPdf();
    const file = await add(pdf, 'कीमत सूची.pdf', alone);
    expect(file).toMatchObject({
      name: 'कीमत सूची.pdf',
      contentType: 'application/pdf',
      sizeBytes: pdf.length,
      department: 'sales',
      uploadedByName: admin.name,
    });
    const got = await sales.raw(
      'GET',
      `/knowledge/files/${file.id}/content?disposition=attachment`,
    );
    expect(got.status).toBe(200);
    expect(got.headers.get('content-disposition')).toContain(
      `filename*=UTF-8''${encodeURIComponent('कीमत सूची.pdf')}`,
    );
    const bytes = await sales.download(`/knowledge/files/${file.id}/content`);
    expect(bytes.bytes.equals(pdf)).toBe(true);
    expect(await listed(sales, `?q=${encodeURIComponent('कीमत')}`)).toEqual([file.id]);
  });

  it('a file of a draft is closed to readers until the guide is published', async () => {
    const picture = await add(await testPhoto(), 'leads-screen.png');
    const paper = await add(await testPdf(), 'attached.pdf');
    const draft = await admin.post<GuideDetail>(
      '/knowledge/guides',
      guideBody('With files', {
        steps: [step('See this', { pictureFileId: picture.id }), step('Done')],
        fileIds: [paper.id],
      }),
    );
    expect(draft.files.map((file) => file.name)).toEqual(['attached.pdf']);
    expect([await open(sales, picture.id), await open(sales, paper.id)]).toEqual([404, 404]);
    expect([await open(admin, picture.id), await open(admin, paper.id)]).toEqual([200, 200]);

    await admin.post(`/knowledge/guides/${draft.id}/status`, { status: 'published', version: 1 });
    expect([await open(sales, picture.id), await open(sales, paper.id)]).toEqual([200, 200]);
    // A picture inside a step is part of the guide, not a file to look for.
    const files = await sales.get<ListedFile[]>('/knowledge/files?department=sales');
    expect(files.find((file) => file.id === paper.id)?.usedIn).toEqual([
      { id: draft.id, title: 'With files' },
    ]);
    expect(files.some((file) => file.id === picture.id)).toBe(false);
    expect(await listed(sales, `?id=${paper.id}`)).toEqual([paper.id]);
    expect(await listed(sales, '?screen=leads')).toContain(paper.id);
    expect(await listed(sales, '?screen=finance')).not.toContain(paper.id);
  });

  it('a writer can look up the file of a draft or an archived guide; a reader cannot', async () => {
    const paper = await add(await testPdf(), 'old-rules.pdf');
    const draft = await admin.post<GuideDetail>(
      '/knowledge/guides',
      guideBody('Old rules', { fileIds: [paper.id] }),
    );
    const look = `?id=${paper.id}`;
    expect([await listed(admin, look), await listed(sales, look)]).toEqual([[paper.id], []]);
    await admin.post(`/knowledge/guides/${draft.id}/status`, { status: 'archived', version: 1 });
    expect([await listed(admin, look), await listed(sales, look)]).toEqual([[paper.id], []]);
    // It is still not a file to look for.
    expect(await listed(admin, '?q=old-rules')).toEqual([]);
  });

  it('a file of a hidden guide is closed, and so is its name', async () => {
    const secret = await add(await testPdf(), 'margin-table.pdf');
    await published(admin, 'Only for accounts', { roleKeys: ['accounts'], fileIds: [secret.id] });
    const own = await add(await testPdf(), 'salary-table.pdf', { ...alone, roleKeys: 'accounts' });
    for (const id of [secret.id, own.id]) {
      expect([await open(sales, id), await open(accounts, id)]).toEqual([404, 200]);
      expect(await listed(sales)).not.toContain(id);
      expect(await listed(accounts)).toContain(id);
    }
    const home = await sales.get<KnowledgeHome>('/knowledge');
    expect(JSON.stringify(home)).not.toContain('salary-table');
  });

  it('counts the files of a department as its list shows them', async () => {
    for (const who of [sales, accounts, admin]) {
      const home = await who.get<KnowledgeHome>('/knowledge');
      const shown = home.departments.find((department) => department.key === 'sales');
      const files = await listed(who, '?department=sales&kind=file');
      const videos = await listed(who, '?department=sales&kind=video');
      expect([shown?.files, shown?.videos]).toEqual([files.length, videos.length]);
      expect(files.length).toBeGreaterThan(0);
    }
  });

  it('sends one part of a video', async () => {
    const bytes = testVideo();
    const video = await add(bytes, 'create-a-lead.mp4', { durationSeconds: '95' });
    expect(video).toMatchObject({ contentType: 'video/mp4', durationSeconds: 95 });
    const guide = await published(admin, 'With a video', { videoFileId: video.id });
    expect(guide.video?.id).toBe(video.id);
    const part = await sales.download(`/knowledge/files/${video.id}/content`, undefined, {
      range: 'bytes=0-99',
    });
    expect([part.status, part.bytes.length]).toEqual([206, 100]);
    expect(part.headers.get('content-range')).toBe(`bytes 0-99/${bytes.length}`);
    expect(part.headers.get('accept-ranges')).toBe('bytes');
    expect(await listed(sales, '?kind=video')).toContain(video.id);
    expect(await listed(sales, '?kind=file')).not.toContain(video.id);
  });

  it('refuses HEIC, a renamed program and a guide video that is a paper', async () => {
    const heic = Buffer.concat([
      Buffer.from([0, 0, 0, 24]),
      Buffer.from('ftypheic'),
      Buffer.alloc(16),
    ]);
    const program = Buffer.concat([Buffer.from('MZ'), Buffer.alloc(64)]);
    for (const [bytes, name] of [
      [heic, 'photo.heic'],
      [program, 'price-list.pdf'],
      [Buffer.alloc(0), 'empty.pdf'],
    ] as const) {
      const reply = await admin.raw('POST', '/knowledge/files', knowledgeForm(bytes, name));
      expect([name, reply.status]).toEqual([name, 400]);
    }
    const noPlace = await admin.raw(
      'POST',
      '/knowledge/files',
      knowledgeForm(await testPdf(), 'lost.pdf', { standalone: 'true' }),
    );
    expect(noPlace.status).toBe(400);
    const paper = await add(await testPdf(), 'not-a-video.pdf');
    const wrong = await admin.raw(
      'POST',
      '/knowledge/guides',
      guideBody('Wrong video', { videoFileId: paper.id }),
    );
    expect(wrong.status).toBe(400);
  });

  it('takes a 90 MB video and refuses more than 100 MB', async () => {
    const big = await add(testVideo(90 * 1024 * 1024), 'long-tour.mp4', alone);
    expect(big.sizeBytes).toBe(90 * 1024 * 1024);
    const tooBig = await admin.raw(
      'POST',
      '/knowledge/files',
      knowledgeForm(testVideo(100 * 1024 * 1024 + 1), 'too-long.mp4'),
    );
    expect(tooBig.status).toBe(413);
  });

  it('a reader cannot upload or remove, and a partner cannot even look', async () => {
    const crew = await Session.code(CREWS.main.lead.phone);
    const file = await add(await testPdf(), 'office-rules.pdf', alone);
    const form = knowledgeForm(await testPdf(), 'mine.pdf');
    const tries = [
      await sales.raw('POST', '/knowledge/files', form),
      await sales.raw('DELETE', `/knowledge/files/${file.id}`),
      await crew.raw('GET', '/knowledge/files'),
      await crew.raw('GET', `/knowledge/files/${file.id}/content`),
    ];
    expect(tries.map((reply) => reply.status)).toEqual([403, 403, 403, 403]);
  });

  it('will not remove a file in use; after that it is gone for readers', async () => {
    const paper = await add(await testPdf(), 'old-checklist.pdf', alone);
    const guide = await published(admin, 'Uses the checklist', { fileIds: [paper.id] });
    const refused = await admin.raw<{ code: string }>('DELETE', `/knowledge/files/${paper.id}`);
    expect([refused.status, refused.body.code]).toEqual([409, 'in_use']);
    await admin.put(`/knowledge/guides/${guide.id}`, editOf(guide, { fileIds: [] }));
    expect((await admin.raw('DELETE', `/knowledge/files/${paper.id}`)).status).toBe(204);
    expect(await open(sales, paper.id)).toBe(404);
    expect(await listed(admin)).not.toContain(paper.id);
    const again = await admin.raw(
      'POST',
      '/knowledge/guides',
      guideBody('T', { fileIds: [paper.id] }),
    );
    expect(again.status).toBe(400);
  });

  it('shows no name for someone who left', async () => {
    const paper = await add(await testPdf(), 'by-someone.pdf', alone);
    await rows(
      "UPDATE knowledge_files SET uploaded_by_user_id = (SELECT id FROM users WHERE status = 'inactive' LIMIT 1) WHERE id = $1",
      [paper.id],
    );
    const files = await sales.get<ListedFile[]>('/knowledge/files?q=by-someone');
    expect(files[0]?.uploadedByName).toBeNull();
  });
});
