import { z } from 'zod';

/** One fact a task records: key, readable label, input kind and an optional hint. */
export const factFieldSchema = z.object({
  key: z.string(),
  label: z.string(),
  input: z.enum(['text', 'number', 'date', 'long', 'choice']),
  hint: z.string().optional(),
  /** The values to pick from, for a `choice` (QA F14). */
  options: z.array(z.string()).readonly().optional(),
  /**
   * A number the value should fall within, e.g. the quoted panel's wattage range
   * ("600–620 Wp"). Outside it the form warns; it never blocks.
   */
  range: z
    .object({ min: z.number().nullable(), max: z.number().nullable(), text: z.string() })
    .optional(),
});
export type FactFieldInfo = z.infer<typeof factFieldSchema>;
