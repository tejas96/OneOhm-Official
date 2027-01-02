import type { GuideCard } from '@oneohm/api-contracts';
import { type KnowledgeStep, knowledgeGuides } from '@oneohm/database';
import { readMinutes } from '@oneohm/domain';
import { addDays, todayIn } from '@oneohm/shared';
import { type InferSelectModel, type SQL, sql } from 'drizzle-orm';

/** "Most read" looks back this many days, today included. */
const READ_DAYS = 30;

/** How often a guide was opened lately: one per person and day. */
export const recentReads = (): SQL<number> => sql<number>`(
  select count(*)::int from "knowledge_reads" r
  where r."guide_id" = "knowledge_guides"."id" and r."day" > ${addDays(todayIn(), -READ_DAYS)}::date
)`;

export const cardColumns = () => ({
  id: knowledgeGuides.id,
  title: knowledgeGuides.title,
  department: knowledgeGuides.department,
  screen: knowledgeGuides.screen,
  summary: knowledgeGuides.summary,
  steps: knowledgeGuides.steps,
  beforeStart: knowledgeGuides.beforeStart,
  videoFileId: knowledgeGuides.videoFileId,
  status: knowledgeGuides.status,
  pinned: knowledgeGuides.pinned,
  updatedAt: knowledgeGuides.updatedAt,
  reads: recentReads(),
});

type Guide = InferSelectModel<typeof knowledgeGuides>;
type CardRow = Pick<
  Guide,
  | 'id'
  | 'title'
  | 'department'
  | 'screen'
  | 'summary'
  | 'steps'
  | 'beforeStart'
  | 'videoFileId'
  | 'status'
  | 'pinned'
  | 'updatedAt'
> & { readonly reads: number };

const words = (step: KnowledgeStep) =>
  [step.title, step.body, step.tip ?? '', step.warning ?? ''].join(' ');

export const cardOf = (row: CardRow): GuideCard => ({
  id: row.id,
  title: row.title,
  department: row.department,
  screen: row.screen,
  summary: row.summary,
  stepCount: row.steps.length,
  readMinutes: readMinutes([row.summary, ...row.beforeStart, ...row.steps.map(words)]),
  hasVideo: row.videoFileId !== null,
  reads: row.reads,
  status: row.status,
  pinned: row.pinned,
  updatedAt: row.updatedAt.toISOString(),
});
