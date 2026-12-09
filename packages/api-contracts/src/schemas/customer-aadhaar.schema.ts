import { IDENTITY_PROBLEM_TEXT, isValidAadhaar } from '@oneohm/domain';
import { z } from 'zod';

/**
 * A customer's Aadhaar as typed: spaces and dashes dropped, then 12 digits with a correct
 * Verhoeff check. An empty string clears the saved number (spec 2026-12-09 §1).
 */
export const customerAadhaarInputSchema = z
  .string()
  .transform((value) => value.replace(/[\s-]+/g, ''))
  .refine((value) => value === '' || isValidAadhaar(value), IDENTITY_PROBLEM_TEXT.aadhaar_invalid);

/** The full number, only from the audited reveal. */
export const customerAadhaarRevealSchema = z.object({ aadhaar: z.string().nullable() });
export type CustomerAadhaarReveal = z.infer<typeof customerAadhaarRevealSchema>;
