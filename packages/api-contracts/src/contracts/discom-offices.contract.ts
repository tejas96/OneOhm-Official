import { initContract } from '@ts-rest/core';
import { z } from 'zod';
import { idSchema } from '../common/primitives';
import { discomOfficeInputSchema, discomOfficeSchema } from '../schemas/discom-office.schema';

const c = initContract();
const idParams = z.object({ id: idSchema });

/** Settings → DISCOMs → a DISCOM → Offices, and the office picker on a customer site. */
export const discomOfficesContract = c.router({
  listDiscomOffices: {
    method: 'GET',
    path: '/discoms/:id/offices',
    pathParams: idParams,
    query: z.object({
      /** Archived offices too (Settings); pickers leave it out and get active ones only. */
      includeArchived: z
        .union([z.boolean(), z.enum(['true', 'false'])])
        .transform((value) => value === true || value === 'true')
        .optional(),
    }),
    responses: { 200: z.array(discomOfficeSchema) },
    summary: 'In-charge names and mobiles only for staff with DISCOM desk access.',
  },
  createDiscomOffice: {
    method: 'POST',
    path: '/discoms/:id/offices',
    pathParams: idParams,
    body: discomOfficeInputSchema,
    responses: { 201: discomOfficeSchema },
    summary: 'Admin and Liaisoning. A division and sub-division already listed is refused.',
  },
  updateDiscomOffice: {
    method: 'PUT',
    path: '/discom-offices/:id',
    pathParams: idParams,
    body: discomOfficeInputSchema,
    responses: { 200: discomOfficeSchema },
    summary: 'Also archives (active false) and brings back. Sites keep an archived office.',
  },
});
