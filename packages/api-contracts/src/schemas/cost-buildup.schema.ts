import { z } from 'zod';
import { paiseSchema } from '../common/primitives';

/** Material + labour + equipment + travel + services → cost; overhead; margin (PRD 3.9 D). */
export const costBuildupSchema = z.object({
  materialPaise: paiseSchema,
  labourPaise: paiseSchema,
  equipmentPaise: paiseSchema,
  travelPaise: paiseSchema,
  servicesPaise: paiseSchema,
  directCostPaise: paiseSchema,
  overheadPaise: paiseSchema,
  fullCostPaise: paiseSchema,
  netPricePaise: paiseSchema,
  marginPaise: paiseSchema,
  marginBp: z.number().int(),
});
export type CostBuildupView = z.infer<typeof costBuildupSchema>;
