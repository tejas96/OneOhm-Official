import { initContract } from '@ts-rest/core';
import { z } from 'zod';
import { idSchema } from '../common/primitives';
import {
  createCustomerGroupSchema,
  customerGroupSchema,
  updateCustomerGroupSchema,
} from '../schemas/customer-group.schema';

const c = initContract();
const idParams = z.object({ id: idSchema });

/** Groups of customers (a housing society, a Gharkul scheme); one group per customer. */
export const customerGroupsContract = c.router({
  listCustomerGroups: {
    method: 'GET',
    path: '/customer-groups',
    responses: { 200: z.array(customerGroupSchema) },
    summary: 'Every group by name, archived ones too, each with its customer count.',
  },
  createCustomerGroup: {
    method: 'POST',
    path: '/customer-groups',
    body: createCustomerGroupSchema,
    responses: { 201: customerGroupSchema },
    summary: 'A name already used (any case) is refused, or answered with that group on `reuse`.',
  },
  updateCustomerGroup: {
    method: 'PATCH',
    path: '/customer-groups/:id',
    pathParams: idParams,
    body: updateCustomerGroupSchema,
    responses: { 200: customerGroupSchema },
    summary: 'Rename, change the note, archive or bring back.',
  },
  mergeCustomerGroup: {
    method: 'POST',
    path: '/customer-groups/:id/merge',
    pathParams: idParams,
    body: z.object({ intoId: idSchema }),
    responses: { 200: customerGroupSchema },
    summary: "Moves this group's customers into the other one and archives this one.",
  },
});
