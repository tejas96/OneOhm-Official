import { z } from 'zod';
import { leadStageSchema } from '../schemas/crm.schema';
import { leadTemperatureSchema } from '../schemas/lead-interest.schema';

/** A yes/no query value: `true`, `"true"`, `false` or `"false"`. */
const flag = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .transform((value) => value === true || value === 'true');

/** Filters of GET /leads. */
export const leadListQuerySchema = z.object({
  stage: leadStageSchema.optional(),
  search: z.string().trim().max(80).optional(),
  open: flag.optional(),
  /** Only open leads that have no owner (managers fix these). */
  unowned: flag.optional(),
  temperature: leadTemperatureSchema.optional(),
  /** Only leads that asked about a loan. */
  wantsLoan: flag.optional(),
});
