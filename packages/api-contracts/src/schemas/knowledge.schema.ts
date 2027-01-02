import { GUIDE_LIMITS, KNOWLEDGE_DEPARTMENTS, KNOWLEDGE_SCREENS } from '@oneohm/domain';
import { z } from 'zod';
import { pageOf, pageQuerySchema } from '../common/paging';
import { idSchema, instantSchema } from '../common/primitives';
import { optional } from './optional-fields';

export const knowledgeDepartmentSchema = z.enum(KNOWLEDGE_DEPARTMENTS);
export const knowledgeScreenSchema = z.enum(KNOWLEDGE_SCREENS);
export const guideStatusSchema = z.enum(['draft', 'published', 'archived']);
export type GuideStatus = z.infer<typeof guideStatusSchema>;

const text = (max: number, tooLong = `Keep it under ${max} letters.`) =>
  z.string().trim().max(max, tooLong);

/** One step. Its id comes from the editor and stays, so a person's ticks stay too. */
export const guideStepSchema = z.object({
  id: idSchema,
  title: text(GUIDE_LIMITS.stepTitle),
  body: text(GUIDE_LIMITS.stepBody),
  pictureFileId: idSchema.nullable(),
  tip: optional(GUIDE_LIMITS.stepNote),
  warning: optional(GUIDE_LIMITS.stepNote),
});
export type GuideStep = z.infer<typeof guideStepSchema>;

export const knowledgeFileSchema = z.object({
  id: idSchema,
  name: z.string(),
  contentType: z.string(),
  sizeBytes: z.number().int().nonnegative(),
  durationSeconds: z.number().int().nullable(),
  department: knowledgeDepartmentSchema.nullable(),
  createdAt: instantSchema,
  /** Null when the person left the company. */
  uploadedByName: z.string().nullable(),
});
export type KnowledgeFile = z.infer<typeof knowledgeFileSchema>;

/** A file in a list, with the guides that show it. */
export const listedFileSchema = knowledgeFileSchema.extend({
  usedIn: z.array(z.object({ id: idSchema, title: z.string() })),
});
export type ListedFile = z.infer<typeof listedFileSchema>;

export const knowledgeFilesQuerySchema = z.object({
  /** Just this file, for a link that opens it. */
  id: idSchema.optional(),
  q: z.string().trim().max(100).optional(),
  department: knowledgeDepartmentSchema.optional(),
  /** Files of the guides that help on this screen. */
  screen: knowledgeScreenSchema.optional(),
  kind: z.enum(['file', 'video']).optional(),
});
export type KnowledgeFilesQuery = z.infer<typeof knowledgeFilesQuerySchema>;

/** The text fields beside the file in an upload. */
export const knowledgeFileFieldsSchema = z
  .object({
    /** What people see; a form field, because a file name in a form loses Hindi letters. */
    name: text(150).optional(),
    department: knowledgeDepartmentSchema.optional(),
    /** Added on its own, not for a guide. */
    standalone: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    /** Who may open a standalone file, with commas between; empty for all staff. */
    roleKeys: z
      .string()
      .max(2000)
      .default('')
      .transform((value) =>
        [...new Set(value.split(',').map((key) => key.trim()))].filter(Boolean),
      ),
    durationSeconds: z.coerce.number().int().min(0).max(86_400).optional(),
  })
  .refine((fields) => !fields.standalone || fields.department, {
    path: ['department'],
    message: 'Pick a department.',
  });

export const guideCardSchema = z.object({
  id: idSchema,
  title: z.string(),
  department: knowledgeDepartmentSchema.nullable(),
  screen: knowledgeScreenSchema.nullable(),
  summary: z.string(),
  stepCount: z.number().int().nonnegative(),
  readMinutes: z.number().int().positive(),
  hasVideo: z.boolean(),
  /** People-days in the last 30 days. */
  reads: z.number().int().nonnegative(),
  status: guideStatusSchema,
  pinned: z.boolean(),
  updatedAt: instantSchema,
});
export type GuideCard = z.infer<typeof guideCardSchema>;

export const guideDetailSchema = guideCardSchema.extend({
  steps: z.array(guideStepSchema),
  beforeStart: z.array(z.string()),
  video: knowledgeFileSchema.nullable(),
  files: z.array(knowledgeFileSchema),
  related: z.array(guideCardSchema),
  /** Empty: all staff. */
  roleKeys: z.array(z.string()),
  version: z.number().int().positive(),
  updatedByName: z.string().nullable(),
  /** The reader's own ticks and answer. */
  doneStepIds: z.array(z.string()),
  helpful: z.boolean().nullable(),
});
export type GuideDetail = z.infer<typeof guideDetailSchema>;

/** A guide as the editor sends it. A draft may have gaps; publishing checks them. */
export const guideInputSchema = z.object({
  title: text(GUIDE_LIMITS.title),
  department: knowledgeDepartmentSchema.nullable(),
  screen: knowledgeScreenSchema.nullable(),
  summary: text(GUIDE_LIMITS.summary),
  steps: z
    .array(guideStepSchema)
    .max(GUIDE_LIMITS.steps, `A guide can have up to ${GUIDE_LIMITS.steps} steps.`)
    .refine((steps) => new Set(steps.map((step) => step.id)).size === steps.length, {
      message: 'Two steps are the same. Remove one and add it again.',
    }),
  beforeStart: z
    .array(text(GUIDE_LIMITS.beforeStartItem).min(1))
    .max(GUIDE_LIMITS.beforeStart, `Up to ${GUIDE_LIMITS.beforeStart} things to keep ready.`),
  videoFileId: idSchema.nullable(),
  fileIds: z
    .array(idSchema)
    .max(GUIDE_LIMITS.files, `A guide can have up to ${GUIDE_LIMITS.files} files.`),
  roleKeys: z.array(z.string().max(80)).max(50),
  pinned: z.boolean(),
});
export type GuideInput = z.infer<typeof guideInputSchema>;

const guideVersion = z.number().int().positive();
export const guideUpdateSchema = guideInputSchema.extend({ version: guideVersion });
export type GuideUpdate = z.infer<typeof guideUpdateSchema>;

export const guideStatusInputSchema = z.object({
  status: guideStatusSchema,
  version: guideVersion,
});

export const guidesQuerySchema = pageQuerySchema.extend({
  q: z.string().trim().max(100).optional(),
  department: knowledgeDepartmentSchema.optional(),
  screen: knowledgeScreenSchema.optional(),
  status: guideStatusSchema.default('published'),
});
export type GuidesQuery = z.infer<typeof guidesQuerySchema>;
export const guidePageSchema = pageOf(guideCardSchema);

export const guideProgressInputSchema = z
  .object({
    doneStepIds: z.array(idSchema).max(200).optional(),
    helpful: z.boolean().nullable().optional(),
  })
  .refine((body) => body.doneStepIds !== undefined || body.helpful !== undefined, {
    message: 'There is nothing to save.',
  });
export type GuideProgressInput = z.infer<typeof guideProgressInputSchema>;

export const knowledgeRecentSchema = z.object({
  kind: z.enum(['guide', 'file']),
  id: idSchema,
  title: z.string(),
  department: knowledgeDepartmentSchema.nullable(),
  /** Null for a guide. */
  contentType: z.string().nullable(),
  addedAt: instantSchema,
});
export type KnowledgeRecent = z.infer<typeof knowledgeRecentSchema>;

export const knowledgeHomeSchema = z.object({
  startHere: z.array(guideCardSchema),
  departments: z.array(
    z.object({
      key: knowledgeDepartmentSchema,
      guides: z.number().int().nonnegative(),
      files: z.number().int().nonnegative(),
      videos: z.number().int().nonnegative(),
    }),
  ),
  popular: z.array(guideCardSchema),
  recent: z.array(knowledgeRecentSchema),
});
export type KnowledgeHome = z.infer<typeof knowledgeHomeSchema>;

export const guideRequestInputSchema = z.object({
  text: z
    .string()
    .trim()
    .min(5, 'Write a few words about what you need.')
    .max(300, 'Keep it under 300 letters.'),
});

export const guideRequestSchema = z.object({
  id: idSchema,
  text: z.string(),
  askedByName: z.string().nullable(),
  createdAt: instantSchema,
});
export type GuideRequest = z.infer<typeof guideRequestSchema>;
