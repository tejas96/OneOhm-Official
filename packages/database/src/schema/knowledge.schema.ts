import { KNOWLEDGE_DEPARTMENTS, KNOWLEDGE_SCREENS } from '@oneohm/domain';
import { sql } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  uuid,
} from 'drizzle-orm/pg-core';
import { calendarDate, createdAt, instant, primaryId, updatedAt, version } from './columns';
import { users } from './identity.schema';

/** One step of a guide. Its id stays when the step moves, so a person's ticks stay too. */
export interface KnowledgeStep {
  readonly id: string;
  readonly title: string;
  readonly body: string;
  readonly pictureFileId: string | null;
  readonly tip: string | null;
  readonly warning: string | null;
}

const roleKeys = () => text('role_keys').array().notNull().default(sql`'{}'::text[]`);

/** A paper, picture or video of the Knowledge Centre. */
export const knowledgeFiles = pgTable(
  'knowledge_files',
  {
    id: primaryId(),
    storageKey: text('storage_key').notNull(),
    name: text('name').notNull(),
    contentType: text('content_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    durationSeconds: integer('duration_seconds'),
    /** Added on its own, so people find it without a guide. */
    standalone: boolean('standalone').notNull().default(false),
    department: text('department', { enum: KNOWLEDGE_DEPARTMENTS }),
    /** Who may open a standalone file; empty means all staff. */
    roleKeys: roleKeys(),
    uploadedByUserId: uuid('uploaded_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    archivedAt: instant('archived_at'),
    createdAt: createdAt(),
  },
  (table) => [index('knowledge_files_department_idx').on(table.department)],
);

/** How to do one job in OneOhm, step by step. */
export const knowledgeGuides = pgTable(
  'knowledge_guides',
  {
    id: primaryId(),
    title: text('title').notNull(),
    department: text('department', { enum: KNOWLEDGE_DEPARTMENTS }),
    /** The screen whose Help button shows this guide. */
    screen: text('screen', { enum: KNOWLEDGE_SCREENS }),
    summary: text('summary').notNull().default(''),
    steps: jsonb('steps').$type<KnowledgeStep[]>().notNull().default([]),
    beforeStart: text('before_start').array().notNull().default(sql`'{}'::text[]`),
    videoFileId: uuid('video_file_id').references(() => knowledgeFiles.id, {
      onDelete: 'set null',
    }),
    /** Who may read it; empty means all staff. */
    roleKeys: roleKeys(),
    pinned: boolean('pinned').notNull().default(false),
    status: text('status', { enum: ['draft', 'published', 'archived'] })
      .notNull()
      .default('draft'),
    version: version(),
    createdByUserId: uuid('created_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    updatedByUserId: uuid('updated_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    publishedAt: instant('published_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index('knowledge_guides_status_department_idx').on(table.status, table.department),
    index('knowledge_guides_screen_idx').on(table.screen),
  ],
);

/** The files at the end of a guide, in order. */
export const knowledgeGuideFiles = pgTable(
  'knowledge_guide_files',
  {
    guideId: uuid('guide_id')
      .notNull()
      .references(() => knowledgeGuides.id, { onDelete: 'cascade' }),
    fileId: uuid('file_id')
      .notNull()
      .references(() => knowledgeFiles.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.guideId, table.fileId] }),
    index('knowledge_guide_files_file_idx').on(table.fileId),
  ],
);

/** A person opened a guide on a day: one row, however often they opened it. */
export const knowledgeReads = pgTable(
  'knowledge_reads',
  {
    guideId: uuid('guide_id')
      .notNull()
      .references(() => knowledgeGuides.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    day: calendarDate('day').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.guideId, table.userId, table.day] }),
    index('knowledge_reads_day_idx').on(table.day),
  ],
);

/** What one person ticked in a guide, and whether it helped. */
export const knowledgeProgress = pgTable(
  'knowledge_progress',
  {
    guideId: uuid('guide_id')
      .notNull()
      .references(() => knowledgeGuides.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    doneStepIds: text('done_step_ids').array().notNull().default(sql`'{}'::text[]`),
    helpful: boolean('helpful'),
    updatedAt: updatedAt(),
  },
  (table) => [primaryKey({ columns: [table.guideId, table.userId] })],
);

/** A guide somebody missed and asked for. */
export const knowledgeRequests = pgTable(
  'knowledge_requests',
  {
    id: primaryId(),
    text: text('text').notNull(),
    askedByUserId: uuid('asked_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    doneAt: instant('done_at'),
    doneByUserId: uuid('done_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (table) => [index('knowledge_requests_open_idx').on(table.doneAt, table.createdAt)],
);
