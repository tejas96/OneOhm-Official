import type { GuideCard, GuideDetail, GuidesQuery, Page } from '@oneohm/api-contracts';
import {
  knowledgeFiles,
  knowledgeGuideFiles,
  knowledgeGuides,
  knowledgeProgress,
  knowledgeReads,
  users,
} from '@oneohm/database';
import { todayIn } from '@oneohm/shared';
import { and, asc, desc, eq, inArray, isNull, ne, or, type SQL, sql } from 'drizzle-orm';
import type { Actor } from '../../common/auth/actor';
import { notFound } from '../../common/http/errors';
import { offsetOf, pageFrom, searchWords } from '../../common/paging';
import { matchRank, matchWords } from '../../common/search-match';
import type { Database } from '../../config/core.module';
import { currentName, FILE_COLUMNS, fileOf } from './file-row';
import { assertStaff, assertWriter, readableGuides, visibleGuides } from './guide-access';
import { cardColumns, cardOf } from './guide-card';

/** The words people see in the steps, without the field names of the stored JSON. */
const STEP_WORDS = sql`(
  select coalesce(string_agg(concat_ws(' ', s->>'title', s->>'body', s->>'tip', s->>'warning'), ' '), '')
  from jsonb_array_elements(${knowledgeGuides.steps}) s
)`;

/** Title, summary and steps: what a search for a guide looks in. */
export const matchGuide = (words: readonly string[]): SQL | undefined =>
  matchWords(words, { text: [knowledgeGuides.title, knowledgeGuides.summary, STEP_WORDS] });

export async function listGuides(
  db: Database,
  actor: Actor,
  query: GuidesQuery,
): Promise<Page<GuideCard>> {
  if (query.status === 'published') assertStaff(actor);
  else assertWriter(actor);
  const where = and(
    eq(knowledgeGuides.status, query.status),
    visibleGuides(actor),
    query.department ? eq(knowledgeGuides.department, query.department) : undefined,
    query.screen ? eq(knowledgeGuides.screen, query.screen) : undefined,
    matchGuide(searchWords(query.q)),
  );
  const offset = offsetOf(query);
  const rows = await db
    .select(cardColumns())
    .from(knowledgeGuides)
    .where(where)
    .orderBy(
      ...(query.q ? [matchRank(query.q, [knowledgeGuides.title])] : []),
      desc(knowledgeGuides.updatedAt),
      asc(knowledgeGuides.id),
    )
    .limit(query.limit)
    .offset(offset);
  return pageFrom(rows.map(cardOf), await db.$count(knowledgeGuides, where), offset, query.limit);
}

/** Up to three guides to read next: the same screen first, then the same department. */
async function relatedTo(
  db: Database,
  actor: Actor,
  guide: Pick<GuideCard, 'id' | 'screen' | 'department'>,
): Promise<GuideCard[]> {
  const near = or(
    guide.screen ? eq(knowledgeGuides.screen, guide.screen) : undefined,
    guide.department ? eq(knowledgeGuides.department, guide.department) : undefined,
  );
  if (!near) return [];
  const rows = await db
    .select(cardColumns())
    .from(knowledgeGuides)
    .where(and(readableGuides(actor), ne(knowledgeGuides.id, guide.id), near))
    .orderBy(
      desc(sql`${knowledgeGuides.screen} is not distinct from ${guide.screen}::text`),
      desc(knowledgeGuides.pinned),
      desc(knowledgeGuides.updatedAt),
      asc(knowledgeGuides.id),
    )
    .limit(3);
  return rows.map(cardOf);
}

/** The guide as this person sees it. A file that was removed since is left out of it. */
export async function readGuide(db: Database, actor: Actor, id: string): Promise<GuideDetail> {
  assertStaff(actor);
  const [row] = await db
    .select({
      ...cardColumns(),
      roleKeys: knowledgeGuides.roleKeys,
      version: knowledgeGuides.version,
      updatedByName: currentName,
    })
    .from(knowledgeGuides)
    .leftJoin(users, eq(users.id, knowledgeGuides.updatedByUserId))
    .where(and(eq(knowledgeGuides.id, id), visibleGuides(actor)))
    .limit(1);
  if (!row) throw notFound('That guide');

  const attached = await db
    .select({ id: knowledgeGuideFiles.fileId })
    .from(knowledgeGuideFiles)
    .where(eq(knowledgeGuideFiles.guideId, id))
    .orderBy(asc(knowledgeGuideFiles.position));
  const used = [
    row.videoFileId,
    ...attached.map((file) => file.id),
    ...row.steps.map((step) => step.pictureFileId),
  ].filter((fileId): fileId is string => fileId !== null);
  const found = used.length
    ? await db
        .select(FILE_COLUMNS)
        .from(knowledgeFiles)
        .leftJoin(users, eq(users.id, knowledgeFiles.uploadedByUserId))
        .where(and(inArray(knowledgeFiles.id, used), isNull(knowledgeFiles.archivedAt)))
    : [];
  const files = new Map(found.map((file) => [file.id, fileOf(file)]));
  const [progress] = await db
    .select()
    .from(knowledgeProgress)
    .where(and(eq(knowledgeProgress.guideId, id), eq(knowledgeProgress.userId, actor.userId)))
    .limit(1);
  const steps = row.steps.map((step) => ({
    ...step,
    pictureFileId: step.pictureFileId && files.has(step.pictureFileId) ? step.pictureFileId : null,
  }));
  const video = row.videoFileId ? (files.get(row.videoFileId) ?? null) : null;
  return {
    ...cardOf(row),
    hasVideo: video !== null,
    steps,
    beforeStart: row.beforeStart,
    video,
    files: attached.flatMap((file) => files.get(file.id) ?? []),
    related: await relatedTo(db, actor, row),
    roleKeys: row.roleKeys,
    version: row.version,
    updatedByName: row.updatedByName,
    doneStepIds: steps
      .map((step) => step.id)
      .filter((step) => progress?.doneStepIds.includes(step)),
    helpful: progress?.helpful ?? null,
  };
}

/** Opens the guide and counts the read: one per person, guide and Indian day. */
export async function openGuide(db: Database, actor: Actor, id: string): Promise<GuideDetail> {
  const guide = await readGuide(db, actor, id);
  if (guide.status !== 'published') return guide;
  const added = await db
    .insert(knowledgeReads)
    .values({ guideId: id, userId: actor.userId, day: todayIn() })
    .onConflictDoNothing()
    .returning({ guideId: knowledgeReads.guideId });
  return { ...guide, reads: guide.reads + added.length };
}
