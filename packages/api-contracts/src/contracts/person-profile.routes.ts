import { initContract } from '@ts-rest/core';
import { z } from 'zod';
import { idSchema } from '../common/primitives';
import {
  celebrationsSchema,
  personIdentityInputSchema,
  personIdentitySchema,
  personPhotoSchema,
} from '../schemas/person-profile.schema';

const c = initContract();
const idParams = z.object({ id: idSchema });

/**
 * Staff profile fields (spec 2026-12-07), part of the people contract: identity and bank
 * (people.identity holders only, every reveal and change audited), the profile photo and
 * the birthdays and work anniversaries for the Today card.
 */
export const personProfileRoutes = c.router({
  getPersonIdentity: {
    method: 'GET',
    path: '/people/:id/identity',
    pathParams: idParams,
    responses: { 200: personIdentitySchema },
    summary: 'Aadhaar, PAN and bank, masked. HR, Accounts, Admin and Super Admin only.',
  },
  revealPersonIdentity: {
    method: 'POST',
    path: '/people/:id/identity/reveal',
    pathParams: idParams,
    body: c.noBody(),
    responses: { 200: personIdentitySchema },
    summary: 'The full numbers; each reveal is written to the audit log.',
  },
  updatePersonIdentity: {
    method: 'PUT',
    path: '/people/:id/identity',
    pathParams: idParams,
    body: personIdentityInputSchema,
    responses: { 200: personIdentitySchema },
    summary: 'Save Aadhaar, PAN, GSTIN and bank (masked answer); audited without the numbers.',
  },
  uploadPersonPhoto: {
    method: 'POST',
    path: '/people/:id/photo',
    pathParams: idParams,
    contentType: 'multipart/form-data',
    body: c.type<FormData>(),
    responses: { 201: personPhotoSchema },
    summary: 'A JPEG, PNG or WebP up to 5 MB in the `file` part; replaces the current photo.',
  },
  removePersonPhoto: {
    method: 'DELETE',
    path: '/people/:id/photo',
    pathParams: idParams,
    body: c.noBody(),
    responses: { 200: personPhotoSchema },
    summary: 'Back to initials; the file stays in the audit trail.',
  },
  listCelebrations: {
    method: 'GET',
    path: '/people/celebrations',
    responses: { 200: celebrationsSchema },
    summary: 'Birthdays and work anniversaries of active people, today and the next 7 days.',
  },
});
