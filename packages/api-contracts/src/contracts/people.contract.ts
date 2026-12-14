import { initContract } from '@ts-rest/core';
import { z } from 'zod';
import {
  calendarDateSchema,
  emailSchema,
  idSchema,
  nameSchema,
  phoneSchema,
} from '../common/primitives';
import { departureSchema } from '../schemas/departure.schema';
import {
  capabilitySchema,
  personBaseSchema,
  personSchema,
  roleKindSchema,
  roleSchema,
} from '../schemas/identity.schema';
import { personProfileInputSchema } from '../schemas/person-profile.schema';
import { personProfileRoutes } from './person-profile.routes';

const c = initContract();
const idParams = z.object({ id: idSchema });

export const peopleContract = c.router({
  listPeople: {
    method: 'GET',
    path: '/people',
    /** With a project: each person carries `nearSite` (lives in the site's pincode or city). */
    query: z.object({ nearProjectId: idSchema.optional() }),
    responses: { 200: z.array(personSchema) },
  },
  createPerson: {
    method: 'POST',
    path: '/people',
    body: z.object({
      fullName: nameSchema,
      email: emailSchema.nullable().optional(),
      phone: phoneSchema,
      employeeCode: z.string().trim().max(40).nullable().optional(),
      designation: z.string().trim().max(120).nullable().optional(),
      roleIds: z.array(idSchema).min(1, 'Choose at least one role.'),
      profile: personProfileInputSchema.optional(),
    }),
    responses: { 201: personSchema },
  },
  updatePerson: {
    method: 'PATCH',
    path: '/people/:id',
    pathParams: idParams,
    body: z.object({
      fullName: nameSchema.optional(),
      email: emailSchema.nullable().optional(),
      phone: phoneSchema.nullable().optional(),
      employeeCode: z.string().trim().max(40).nullable().optional(),
      /** Clears the web password, signs them out everywhere and sends the invite again. */
      requireNewPassword: z.literal(true).optional(),
      roleIds: z.array(idSchema).min(1, 'Choose at least one role.').optional(),
      status: z.enum(['active', 'inactive']).optional(),
      onLeave: z.boolean().optional(),
      designation: z.string().trim().max(120).nullable().optional(),
      skills: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
      /** Own open-task limit; null goes back to the company default. */
      openTaskLimit: z.number().int().min(1).max(500).nullable().optional(),
      /** Location on or off for this person; null follows their roles and the company. */
      tracking: z.enum(['on', 'off']).nullable().optional(),
      /** Home or base place, where travel is paid from; null clears it. */
      base: personBaseSchema.nullable().optional(),
      /** Monthly pay in paise (up to ₹50,00,000) for the month sheet; null clears it. */
      monthlyPayPaise: z.number().int().min(0).max(500_000_000).nullable().optional(),
      /** Who the person reports to; null for no one. */
      reportsToUserId: idSchema.nullable().optional(),
      /** Personal details and the reseller firm; only the keys given change. */
      profile: personProfileInputSchema.optional(),
    }),
    responses: { 200: personSchema },
  },
  /** A base place worked out from where the person's duty started in the last 7 days (median). */
  getBaseSuggestion: {
    method: 'GET',
    path: '/people/:id/base-suggestion',
    pathParams: idParams,
    responses: {
      200: z.object({
        suggestion: z
          .object({
            latitude: z.number(),
            longitude: z.number(),
            /** How many of the last 7 days had a start position. */
            days: z.number().int(),
          })
          .nullable(),
      }),
    },
  },
  invitePerson: {
    method: 'POST',
    path: '/people/:id/invite',
    pathParams: idParams,
    body: c.noBody(),
    responses: { 202: personSchema },
  },
  releasePhone: {
    method: 'POST',
    path: '/people/:id/release-phone',
    pathParams: idParams,
    body: c.noBody(),
    responses: { 200: personSchema },
  },
  getDeparture: {
    method: 'GET',
    path: '/people/:id/departure',
    pathParams: idParams,
    responses: { 200: departureSchema },
  },
  /** Remove from team: all open work goes to one person in the same step (spec Flow 5). */
  removePerson: {
    method: 'POST',
    path: '/people/:id/remove',
    pathParams: idParams,
    body: z.object({
      handToUserId: idSchema,
      lastWorkingDay: calendarDateSchema,
      tellCustomers: z.boolean(),
    }),
    responses: { 200: personSchema },
  },
  /** Add a past member back: active, no password, a new invite; their work stays put. */
  rejoinPerson: {
    method: 'POST',
    path: '/people/:id/rejoin',
    pathParams: idParams,
    body: c.noBody(),
    responses: { 200: personSchema },
  },
  listRoles: { method: 'GET', path: '/roles', responses: { 200: z.array(roleSchema) } },
  createRole: {
    method: 'POST',
    path: '/roles',
    body: z.object({
      name: nameSchema,
      kind: roleKindSchema,
      description: z.string().trim().max(400).default(''),
      capabilities: z.array(capabilitySchema),
    }),
    responses: { 201: roleSchema },
  },
  updateRole: {
    method: 'PATCH',
    path: '/roles/:id',
    pathParams: idParams,
    body: z.object({
      name: nameSchema.optional(),
      description: z.string().trim().max(400).optional(),
      capabilities: z.array(capabilitySchema).optional(),
      archived: z.boolean().optional(),
    }),
    responses: { 200: roleSchema },
  },
  listCapabilities: {
    method: 'GET',
    path: '/capabilities',
    responses: { 200: z.array(capabilitySchema) },
  },
  ...personProfileRoutes,
});
