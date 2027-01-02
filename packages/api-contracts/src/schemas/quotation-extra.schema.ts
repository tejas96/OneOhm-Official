import { EXTRA_KINDS } from '@oneohm/domain';
import { z } from 'zod';
import { idSchema, paiseSchema, unitSchema } from '../common/primitives';

export const extraKindSchema = z.enum(EXTRA_KINDS);

/**
 * A line sales adds by hand (PRD 3.5, 3.9): an optional item (shown, not in the total),
 * a gift (free, its cost kept or carried by the price), a site-specific charge, or an
 * adjustment up or down.
 * Anything but an optional item needs a reason. With `productId`, the catalog fills the
 * price, cost and GST.
 */
export const extraLineInputSchema = z
  .object({
    kind: extraKindSchema,
    productId: idSchema.nullable().optional(),
    description: z.string().trim().min(2, 'Describe the item.').max(160),
    quantity: z.number().positive().max(10_000).default(1),
    unit: unitSchema.default('nos'),
    unitPricePaise: paiseSchema.min(-10_00_00_000).max(10_00_00_000).default(0),
    unitCostPaise: paiseSchema.min(0).max(10_00_00_000).default(0),
    reason: z.string().trim().max(300).default(''),
    /** Gifts only: the price carries the gift's cost; the customer never sees the amount. */
    addToPrice: z.boolean().optional(),
  })
  .superRefine((line, context) => {
    if (line.kind !== 'optional' && line.reason.length < 3)
      context.addIssue({ code: 'custom', path: ['reason'], message: 'Say why this line is here.' });
    if (line.kind === 'adjustment' && line.unitPricePaise === 0)
      context.addIssue({ code: 'custom', path: ['unitPricePaise'], message: 'Enter the amount.' });
    if (line.addToPrice && line.kind !== 'gift')
      context.addIssue({
        code: 'custom',
        path: ['addToPrice'],
        message: 'Only the cost of a gift can be added to the price.',
      });
    if (line.kind !== 'adjustment' && line.unitPricePaise < 0)
      context.addIssue({
        code: 'custom',
        path: ['unitPricePaise'],
        message: 'Use an adjustment to lower the price.',
      });
  });
export type ExtraLineInput = z.infer<typeof extraLineInputSchema>;
