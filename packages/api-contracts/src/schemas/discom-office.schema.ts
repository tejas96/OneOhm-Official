import { z } from 'zod';
import { idSchema } from '../common/primitives';
import { siteOfficeRefSchema } from './crm.schema';
import { optional, optionalPhone } from './optional-fields';

/**
 * A DISCOM's office (Settings → DISCOMs → Offices): circle → division → sub-division,
 * with the in-charge of the circle and of the division. Liaisoning works office by office.
 */
export const discomOfficeInputSchema = z.object({
  circle: z.string().trim().min(2, 'Enter the circle.').max(80),
  division: z.string().trim().min(2, 'Enter the division.').max(80),
  subdivision: optional(80),
  circleInchargeName: optional(80),
  /** Indian mobile; stored as +91… */
  circleInchargePhone: optionalPhone.default(null),
  divisionInchargeName: optional(80),
  divisionInchargePhone: optionalPhone.default(null),
  address: optional(300),
  active: z.boolean().default(true),
});
export type DiscomOfficeInput = z.input<typeof discomOfficeInputSchema>;
export type DiscomOfficeData = z.output<typeof discomOfficeInputSchema>;

/**
 * One office as Settings and pickers read it. The in-charge names and mobiles are null
 * for staff without DISCOM desk access (they only pick the office on a site).
 */
export const discomOfficeSchema = siteOfficeRefSchema.extend({
  discomId: idSchema,
  circleInchargeName: z.string().nullable(),
  circleInchargePhone: z.string().nullable(),
  divisionInchargeName: z.string().nullable(),
  divisionInchargePhone: z.string().nullable(),
  address: z.string().nullable(),
  /** Customer sites that name this office. */
  sites: z.number().int(),
});
export type DiscomOffice = z.infer<typeof discomOfficeSchema>;

/** The office on a DISCOM desk row, with the division in-charge to call. */
export const deskOfficeSchema = siteOfficeRefSchema.extend({
  inchargeName: z.string().nullable(),
  inchargePhone: z.string().nullable(),
});
export type DeskOffice = z.infer<typeof deskOfficeSchema>;
