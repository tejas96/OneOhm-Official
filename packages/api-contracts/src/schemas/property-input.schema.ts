import { MAX_LOAD_W, MAX_SYSTEM_WP } from '@oneohm/domain';
import { z } from 'zod';
import { consumerNumberSchema, idSchema } from '../common/primitives';
import { subsidyCategorySchema } from './crm.schema';

/** A size someone asks for; a typing slip ("999999 kW") is refused, not saved. */
export const systemWpSchema = z
  .number()
  .int()
  .positive('Enter the size in kW, like 3 or 4.5.')
  .max(MAX_SYSTEM_WP, `Enter ${MAX_SYSTEM_WP / 1000} kW or less.`);

/** The sanctioned load of a site, with the same guard against a typing slip. */
const loadWSchema = z
  .number()
  .int()
  .positive('Enter the load in kW, like 5.')
  .max(MAX_LOAD_W, `Enter ${MAX_LOAD_W / 1000} kW or less.`);

/** A site as staff type it: the address, the electricity connection and the pin. */
export const propertyInputSchema = z.object({
  label: z.string().trim().min(1).max(120),
  addressLine: z.string().trim().min(3, 'Enter the site address.').max(400),
  city: z.string().trim().min(2).max(80),
  district: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80).default('Maharashtra'),
  pincode: z
    .string()
    .trim()
    .regex(/^[1-9]\d{5}$/, 'Enter a 6-digit PIN code, like 415001.')
    .nullable()
    .optional(),
  subsidyCategory: subsidyCategorySchema,
  households: z.number().int().positive().nullable().optional(),
  discomId: idSchema.nullable().optional(),
  /** One of the DISCOM's active offices; cleared when the DISCOM changes without one. */
  discomOfficeId: idSchema.nullable().optional(),
  /** Unique: no two sites share a consumer number. */
  consumerNumber: consumerNumberSchema.nullable().optional(),
  meterHolderName: z.string().trim().max(160).nullable().optional(),
  sanctionedLoadW: loadWSchema.nullable().optional(),
  phase: z.enum(['single', 'three']).nullable().optional(),
  meterInSocietyName: z.boolean().nullable().optional(),
  /** Floors above the ground floor; 0 is a building with the ground floor only. */
  floors: z.number().int().min(0).max(40).default(1),
  /** GPS of the site; staff correct it when the survey pin was off. */
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  /** How a changed point was set on the web; typed numbers when left out. */
  locationSource: z.enum(['map_pin', 'typed', 'address']).optional(),
});
export type PropertyInput = z.infer<typeof propertyInputSchema>;
