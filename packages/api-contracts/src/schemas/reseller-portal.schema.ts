import { z } from 'zod';
import { calendarDateSchema, idSchema, instantSchema, paiseSchema } from '../common/primitives';
import { leadStageSchema } from './crm.schema';
import {
  commissionEntrySchema,
  commissionRuleSchema,
  incentiveStatusSchema,
  incentiveTotalsSchema,
} from './incentives.schema';
import { epcStageSchema } from './project.schema';

/**
 * A reseller's own customer, as the reseller may see it: progress and their commission,
 * never margins, internal notes or anyone else's leads (PRD 4.8).
 */
export const resellerCustomerSchema = z.object({
  leadId: idSchema,
  name: z.string(),
  city: z.string(),
  leadStage: leadStageSchema,
  estimatedWp: z.number().int().nullable(),
  createdAt: instantSchema,
  project: z
    .object({
      id: idSchema,
      code: z.string(),
      capacityWp: z.number().int(),
      status: z.string(),
      currentStage: epcStageSchema,
      progressBp: z.number().int(),
      valuePaise: paiseSchema,
      startDate: calendarDateSchema,
    })
    .nullable(),
  commission: z
    .object({
      status: incentiveStatusSchema.or(z.literal('upcoming')),
      amountPaise: paiseSchema,
    })
    .nullable(),
});
export type ResellerCustomer = z.infer<typeof resellerCustomerSchema>;

/** What a signed-in reseller sees about their own commission. */
export const resellerEarningsSchema = z.object({
  rule: commissionRuleSchema,
  totals: incentiveTotalsSchema,
  /** Commission still to be earned on projects that have not reached the event. */
  upcomingPaise: paiseSchema,
  entries: z.array(commissionEntrySchema.omit({ reseller: true, approvedBy: true })),
});
export type ResellerEarnings = z.infer<typeof resellerEarningsSchema>;
