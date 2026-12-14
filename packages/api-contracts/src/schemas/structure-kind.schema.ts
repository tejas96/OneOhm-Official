import { z } from 'zod';
import { structureTypeSchema } from './quotation.schema';

/** A structure kind on the rate card, as pickers list it (no prices). */
export const structureKindSchema = z.object({
  key: structureTypeSchema,
  /** Its own name; null means a built-in kind that keeps its own words. */
  name: z.string().nullable(),
  builtIn: z.boolean(),
  /** Not offered for new quotations; still named on quotations that have it. */
  archived: z.boolean(),
});
export type StructureKindView = z.infer<typeof structureKindSchema>;
