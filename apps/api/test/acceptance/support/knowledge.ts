import { randomUUID } from 'node:crypto';
import type { GuideDetail } from '@oneohm/api-contracts';
import type { Session } from './http';

export const step = (title: string, more: Record<string, unknown> = {}) => ({
  id: randomUUID(),
  title,
  body: `How to do "${title}".`,
  pictureFileId: null,
  tip: null,
  warning: null,
  ...more,
});

/** A whole guide, ready to publish; `more` changes what a scenario is about. */
export const guideBody = (title: string, more: Record<string, unknown> = {}) => ({
  title,
  department: 'sales',
  screen: 'leads',
  summary: 'What to do, step by step.',
  steps: [step('Open the screen'), step('Press the button')],
  beforeStart: ['Keep the phone number ready'],
  videoFileId: null,
  fileIds: [],
  roleKeys: [],
  pinned: false,
  ...more,
});

/** The same guide as it is now, as the editor sends it back. */
export const editOf = (guide: GuideDetail, more: Record<string, unknown> = {}) => ({
  title: guide.title,
  department: guide.department,
  screen: guide.screen,
  summary: guide.summary,
  steps: guide.steps,
  beforeStart: guide.beforeStart,
  videoFileId: guide.video?.id ?? null,
  fileIds: guide.files.map((file) => file.id),
  roleKeys: guide.roleKeys,
  pinned: guide.pinned,
  version: guide.version,
  ...more,
});

export async function published(
  admin: Session,
  title: string,
  more: Record<string, unknown> = {},
): Promise<GuideDetail> {
  const draft = await admin.post<GuideDetail>('/knowledge/guides', guideBody(title, more));
  return admin.post<GuideDetail>(`/knowledge/guides/${draft.id}/status`, {
    status: 'published',
    version: draft.version,
  });
}

/** A file as the editor sends it: its name goes as its own field, so Hindi letters stay. */
export function knowledgeForm(
  bytes: Buffer,
  name: string,
  fields: Record<string, string> = {},
): FormData {
  const form = new FormData();
  form.set('name', name);
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  form.set('file', new Blob([new Uint8Array(bytes)]), name);
  return form;
}

/** Bytes that are an MP4 with a picture track, `size` bytes long. */
export function testVideo(size = 4096): Buffer {
  const bytes = Buffer.alloc(size, 1);
  Buffer.concat([
    Buffer.from([0, 0, 0, 24]),
    Buffer.from('ftypisom'),
    Buffer.alloc(12),
    Buffer.from('hdlr'),
    Buffer.alloc(8),
    Buffer.from('vide'),
  ]).copy(bytes);
  return bytes;
}
