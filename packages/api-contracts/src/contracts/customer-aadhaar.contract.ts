import { initContract } from '@ts-rest/core';
import { z } from 'zod';
import { idSchema } from '../common/primitives';
import { customerAadhaarRevealSchema } from '../schemas/customer-aadhaar.schema';

const c = initContract();

/** A customer's full Aadhaar, for customers.identity holders only; every reveal is audited. */
export const customerAadhaarContract = c.router({
  revealCustomerAadhaar: {
    method: 'POST',
    path: '/customers/:id/aadhaar/reveal',
    pathParams: z.object({ id: idSchema }),
    body: z.object({}).optional(),
    responses: { 200: customerAadhaarRevealSchema },
    summary: 'Admin, Accounts, Liaisoning and Super Admin; writes an audit row.',
  },
});
