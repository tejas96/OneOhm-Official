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
