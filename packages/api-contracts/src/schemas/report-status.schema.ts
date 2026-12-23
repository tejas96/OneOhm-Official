import { z } from 'zod';
import { idSchema, instantSchema } from '../common/primitives';

/** One report of a project: ready, or what it still needs (PRD 3.18). */
export const reportStatusSchema = z.object({
  key: z.string(),
  name: z.string(),
  status: z.enum(['ready', 'missing', 'not_needed']),
  missing: z.array(
    z.object({
      field: z.string(),
      label: z.string(),
      taskTitle: z.string().nullable(),
      /** The project's own values to pick from (its structures); else the detail's usual ones. */
      options: z.array(z.string()).optional(),
    }),
  ),
  /** The task this report waits for before it can be made (its trigger), if any. */
  waitingFor: z.string().nullable().optional(),
  /** The customer sees it in their app once ready (its DISCOM's format, Settings → DISCOMs). */
  customerVisible: z.boolean().optional(),
  /**
   * Its copy in the project documents (PRD 3.18): when saved, when handed in, and whether
   * the data behind it changed after that (a submitted report is not saved again by itself).
   */
  filing: z
    .object({
      documentId: idSchema.nullable(),
      savedAt: instantSchema.nullable(),
      submittedAt: instantSchema.nullable(),
      changedSinceSaved: z.boolean(),
      changedAfterSubmission: z.boolean(),
    })
    .optional(),
});
export type ReportStatus = z.infer<typeof reportStatusSchema>;
