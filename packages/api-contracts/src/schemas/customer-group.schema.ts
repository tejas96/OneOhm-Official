import { z } from 'zod';
import { idSchema } from '../common/primitives';

/** A group name: one line, as people say it ("Gharkul Phase 2"). */
export const customerGroupNameSchema = z
  .string()
  .trim()
  .min(2, 'Use at least 2 characters.')
  .max(80, 'Keep it under 80 characters.');

/** The group a customer belongs to, wherever the customer is shown. */
export const customerGroupRefSchema = z.object({
  id: idSchema,
  name: z.string(),
  /** False once archived: it stays on its customers but is not offered for new ones. */
  active: z.boolean(),
});
export type CustomerGroupRef = z.infer<typeof customerGroupRefSchema>;

/** A group in Settings and pickers, with how many customers are in it. */
export const customerGroupSchema = customerGroupRefSchema.extend({
  note: z.string().nullable(),
  customerCount: z.number().int().nonnegative(),
});
export type CustomerGroup = z.infer<typeof customerGroupSchema>;

export const createCustomerGroupSchema = z.object({
  name: customerGroupNameSchema,
  note: z.string().trim().max(300).nullable().optional(),
  /**
   * From a picker: a group already named this (any case) is answered instead of a new one.
   * Left out (Settings): the same name is refused with a clear message.
   */
  reuse: z.boolean().optional(),
});
export type CreateCustomerGroup = z.infer<typeof createCustomerGroupSchema>;

export const updateCustomerGroupSchema = z.object({
  name: customerGroupNameSchema.optional(),
  note: z.string().trim().max(300).nullable().optional(),
  active: z.boolean().optional(),
});
export type UpdateCustomerGroup = z.infer<typeof updateCustomerGroupSchema>;
