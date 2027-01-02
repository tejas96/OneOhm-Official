import type {
  GuideDetail,
  GuideInput,
  GuideProgressInput,
  GuideStatus,
  GuideUpdate,
} from '@oneohm/api-contracts';
import {
  type DatabaseExecutor,
  knowledgeGuideFiles,
  knowledgeGuides,
  knowledgeProgress,
} from '@oneohm/database';
import { and, eq } from 'drizzle-orm';
import { recordAudit } from '../../common/audit';
import type { Actor } from '../../common/auth/actor';
import { conflict, notFound } from '../../common/http/errors';
import type { Database } from '../../config/core.module';
import { assertStaff, assertWriter, visibleGuides } from './guide-access';
import { assertPublishable, checkGuideLinks } from './guide-check';
import { readGuide } from './guide-read';

const columnsOf = (input: GuideInput, actor: Actor) => ({
  title: input.title,
  department: input.department,
  screen: input.screen,
  summary: input.summary,
  steps: input.steps,
  beforeStart: input.beforeStart,
  videoFileId: input.videoFileId,
  roleKeys: [...new Set(input.roleKeys)],
  pinned: input.pinned,
  updatedByUserId: actor.userId,
});

async function attachFiles(db: DatabaseExecutor, guideId: string, fileIds: readonly string[]) {
  await db.delete(knowledgeGuideFiles).where(eq(knowledgeGuideFiles.guideId, guideId));
  const rows = [...new Set(fileIds)].map((fileId, position) => ({ guideId, fileId, position }));
  if (rows.length > 0) await db.insert(knowledgeGuideFiles).values(rows);
}

/** The guide, held until the change is saved; 409 when someone saved it after `version`. */
async function holdGuide(db: DatabaseExecutor, id: string, version: number) {
  const [guide] = await db
    .select()
    .from(knowledgeGuides)
    .where(eq(knowledgeGuides.id, id))
    .for('update');
  if (!guide) throw notFound('That guide');
  if (guide.version !== version)
    throw conflict('Someone else changed this guide. Reload and try again.', 'stale');
  return guide;
}

export async function createGuide(
  db: Database,
  actor: Actor,
  input: GuideInput,
): Promise<GuideDetail> {
  assertWriter(actor);
  const id = await db.transaction(async (tx) => {
    await checkGuideLinks(tx, input);
    const [row] = await tx
      .insert(knowledgeGuides)
      .values({ ...columnsOf(input, actor), createdByUserId: actor.userId })
      .returning({ id: knowledgeGuides.id });
    if (!row) throw new Error('Guide insert returned nothing.');
    await attachFiles(tx, row.id, input.fileIds);
    await recordAudit(tx, actor.userId, 'knowledge.guide_created', 'knowledge_guide', row.id, {
      title: input.title,
    });
    return row.id;
  });
  return readGuide(db, actor, id);
}

export async function updateGuide(
  db: Database,
  actor: Actor,
  id: string,
  input: GuideUpdate,
): Promise<GuideDetail> {
  assertWriter(actor);
  await db.transaction(async (tx) => {
    const before = await holdGuide(tx, id, input.version);
    if (before.status === 'published') assertPublishable(input);
    await checkGuideLinks(tx, input, before.roleKeys);
    await tx
      .update(knowledgeGuides)
      .set({ ...columnsOf(input, actor), version: before.version + 1, updatedAt: new Date() })
      .where(eq(knowledgeGuides.id, id));
    await attachFiles(tx, id, input.fileIds);
    // A draft saves itself every few seconds; only changes people can read are worth a record.
    if (before.status === 'published')
      await recordAudit(tx, actor.userId, 'knowledge.guide_updated', 'knowledge_guide', id, {
        title: input.title,
      });
  });
  return readGuide(db, actor, id);
}

const STATUS_ACTION: Readonly<Record<GuideStatus, string>> = {
  published: 'knowledge.guide_published',
  archived: 'knowledge.guide_archived',
  draft: 'knowledge.guide_unpublished',
};

export async function setGuideStatus(
  db: Database,
  actor: Actor,
  id: string,
  change: { readonly status: GuideStatus; readonly version: number },
): Promise<GuideDetail> {
  assertWriter(actor);
  await db.transaction(async (tx) => {
    const guide = await holdGuide(tx, id, change.version);
    if (guide.status === change.status) return;
    if (change.status === 'published') assertPublishable(guide);
    await tx
      .update(knowledgeGuides)
      .set({
        status: change.status,
        version: guide.version + 1,
        publishedAt:
          change.status === 'published' ? (guide.publishedAt ?? new Date()) : guide.publishedAt,
        updatedByUserId: actor.userId,
        updatedAt: new Date(),
      })
      .where(eq(knowledgeGuides.id, id));
    await recordAudit(tx, actor.userId, STATUS_ACTION[change.status], 'knowledge_guide', id, {
      title: guide.title,
    });
  });
  return readGuide(db, actor, id);
}

/** The reader's own ticks and answer; what is left out stays as it was. */
export async function saveProgress(
  db: Database,
  actor: Actor,
  id: string,
  input: GuideProgressInput,
): Promise<void> {
  assertStaff(actor);
  const [guide] = await db
    .select({ steps: knowledgeGuides.steps })
    .from(knowledgeGuides)
    .where(and(eq(knowledgeGuides.id, id), visibleGuides(actor)))
    .limit(1);
  if (!guide) throw notFound('That guide');
  const change = {
    ...(input.doneStepIds
      ? {
          doneStepIds: guide.steps
            .map((step) => step.id)
            .filter((step) => input.doneStepIds?.includes(step)),
        }
      : {}),
    ...(input.helpful !== undefined ? { helpful: input.helpful } : {}),
    updatedAt: new Date(),
  };
  await db
    .insert(knowledgeProgress)
    .values({ guideId: id, userId: actor.userId, ...change })
    .onConflictDoUpdate({
      target: [knowledgeProgress.guideId, knowledgeProgress.userId],
      set: change,
    });
}
