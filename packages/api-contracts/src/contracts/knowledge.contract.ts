import { initContract } from '@ts-rest/core';
import { z } from 'zod';
import { idSchema } from '../common/primitives';
import {
  guideDetailSchema,
  guideInputSchema,
  guidePageSchema,
  guideProgressInputSchema,
  guideRequestInputSchema,
  guideRequestSchema,
  guideStatusInputSchema,
  guidesQuerySchema,
  guideUpdateSchema,
  knowledgeHomeSchema,
} from '../schemas/knowledge.schema';

const c = initContract();
const byId = z.object({ id: idSchema });

/**
 * The Knowledge Centre: how-to guides, files and videos. Every staff member reads it;
 * `knowledge.manage` writes it. Partners, resellers and customers get 403.
 */
export const knowledgeContract = c.router({
  home: {
    method: 'GET',
    path: '/knowledge',
    responses: { 200: knowledgeHomeSchema },
    summary: 'What to read first, the departments with their counts, most read, newest.',
  },
  guides: {
    method: 'GET',
    path: '/knowledge/guides',
    query: guidesQuerySchema,
    responses: { 200: guidePageSchema },
    summary: 'Published guides; other states need `knowledge.manage`.',
  },
  guide: {
    method: 'GET',
    path: '/knowledge/guides/:id',
    pathParams: byId,
    responses: { 200: guideDetailSchema },
    summary: 'One guide; opening a published guide counts as a read, once a day.',
  },
  createGuide: {
    method: 'POST',
    path: '/knowledge/guides',
    body: guideInputSchema,
    responses: { 201: guideDetailSchema },
    summary: 'A new draft.',
  },
  updateGuide: {
    method: 'PUT',
    path: '/knowledge/guides/:id',
    pathParams: byId,
    body: guideUpdateSchema,
    responses: { 200: guideDetailSchema },
    summary: 'Saves the whole guide; 409 `stale` when someone else saved it first.',
  },
  setGuideStatus: {
    method: 'POST',
    path: '/knowledge/guides/:id/status',
    pathParams: byId,
    body: guideStatusInputSchema,
    responses: { 200: guideDetailSchema },
    summary: 'Publish, archive, or back to draft.',
  },
  saveProgress: {
    method: 'PUT',
    path: '/knowledge/guides/:id/progress',
    pathParams: byId,
    body: guideProgressInputSchema,
    responses: { 204: c.noBody() },
    summary: 'The reader’s own ticks, and whether the guide helped.',
  },
  requestGuide: {
    method: 'POST',
    path: '/knowledge/requests',
    body: guideRequestInputSchema,
    responses: { 201: z.object({ id: idSchema }) },
    summary: 'Asks for a guide that is missing; alerts everyone who writes guides.',
  },
  requests: {
    method: 'GET',
    path: '/knowledge/requests',
    responses: { 200: z.array(guideRequestSchema) },
    summary: 'Open requests, newest first.',
  },
  closeRequest: {
    method: 'POST',
    path: '/knowledge/requests/:id/done',
    pathParams: byId,
    body: c.noBody(),
    responses: { 204: c.noBody() },
  },
});
