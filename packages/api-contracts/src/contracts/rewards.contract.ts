import { initContract } from '@ts-rest/core';
import { z } from 'zod';
import { idSchema } from '../common/primitives';
import {
  decideMonthInputSchema,
  monthlyPersonSchema,
  monthlyReviewSchema,
  monthSchema,
} from '../schemas/monthly-review.schema';
import {
  decisionStatusSchema,
  pointsEntrySchema,
  pointsStandingSchema,
  workforcePolicyBodySchema,
  workforcePolicySchema,
  workLocationInputSchema,
  workLocationSchema,
} from '../schemas/workforce.schema';

const c = initContract();
const idParams = z.object({ id: idSchema });
const settingsBody = z.object({
  policy: workforcePolicySchema,
  locations: z.array(workLocationSchema),
});

/** Points and recognition (PRD 4.7, Flow G), and the workforce rules (PRD 7.2). */
export const rewardsContract = c.router({
  standings: {
    method: 'GET',
    path: '/points/standings',
    responses: { 200: z.array(pointsStandingSchema) },
  },
  listPoints: {
    method: 'GET',
    path: '/points',
    query: z.object({ status: decisionStatusSchema.optional() }),
    responses: { 200: z.array(pointsEntrySchema) },
  },
  givePoints: {
    method: 'POST',
    path: '/points',
    body: z.object({
      userId: idSchema,
      points: z.number().int().min(1),
      reason: z.string().trim().min(3, 'Say what it is for.').max(300),
    }),
    responses: { 201: pointsEntrySchema },
  },
  decidePoints: {
    method: 'POST',
    path: '/points/:id/decide',
    pathParams: idParams,
    body: z.object({ approve: z.boolean() }),
    responses: { 200: pointsEntrySchema },
  },
  monthlyReview: {
    method: 'GET',
    path: '/points/monthly',
    query: z.object({ month: monthSchema }),
    responses: { 200: monthlyReviewSchema },
    summary: 'Each staff member’s month: points, rates and the owner’s decision.',
  },
  monthlyPerson: {
    method: 'GET',
    path: '/points/monthly/:id',
    pathParams: idParams,
    query: z.object({ month: monthSchema }),
    responses: { 200: monthlyPersonSchema },
  },
  decideMonth: {
    method: 'POST',
    path: '/points/monthly/:id/decide',
    pathParams: idParams,
    body: decideMonthInputSchema,
    responses: { 200: monthlyReviewSchema },
    summary: 'No money, or propose a bonus that still needs payment approval.',
  },
  workforceSettings: {
    method: 'GET',
    path: '/settings/workforce',
    responses: { 200: settingsBody },
  },
  saveWorkforcePolicy: {
    method: 'PUT',
    path: '/settings/workforce',
    body: workforcePolicyBodySchema,
    responses: { 200: settingsBody },
  },
  addWorkLocation: {
    method: 'POST',
    path: '/settings/work-locations',
    body: workLocationInputSchema,
    responses: { 201: settingsBody },
  },
  updateWorkLocation: {
    method: 'PATCH',
    path: '/settings/work-locations/:id',
    pathParams: idParams,
    body: workLocationInputSchema.partial(),
    responses: { 200: settingsBody },
  },
});
