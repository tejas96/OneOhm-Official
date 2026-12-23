import { initContract } from '@ts-rest/core';
import { z } from 'zod';
import { phoneSchema } from '../common/primitives';
import { currentUserSchema } from '../schemas/identity.schema';

const c = initContract();

export const authContract = c.router({
  signIn: {
    method: 'POST',
    path: '/auth/sign-in',
    body: z.object({
      identifier: z.string().trim().min(1, 'Enter your email, employee ID or mobile number.'),
      password: z.string().min(1, 'Enter your password.'),
    }),
    responses: { 200: z.object({ user: currentUserSchema }) },
    summary:
      'Web sign-in with email, employee ID or mobile number and password. Sets the session cookie.',
  },
  requestOtp: {
    method: 'POST',
    path: '/auth/otp',
    body: z.object({ phone: phoneSchema }),
    responses: { 202: z.object({ expiresInSeconds: z.number().int() }) },
    summary: 'Mobile sign-in: text a one-time code (MSG91).',
  },
  verifyOtp: {
    method: 'POST',
    path: '/auth/otp/verify',
    body: z.object({
      phone: phoneSchema,
      code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code.'),
    }),
    responses: { 200: z.object({ token: z.string(), user: currentUserSchema }) },
  },
  requestPasswordCode: {
    method: 'POST',
    path: '/auth/password/code',
    body: z.object({ phone: phoneSchema }),
    responses: { 202: z.object({ expiresInSeconds: z.number().int() }) },
    summary: 'First sign-in or forgot password: text a code to the registered phone.',
  },
  checkPasswordCode: {
    method: 'POST',
    path: '/auth/password/check',
    body: z.object({
      phone: phoneSchema,
      code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code.'),
    }),
    responses: { 200: z.object({ ok: z.literal(true) }) },
    summary:
      'Says whether the texted code is right, before a new password is typed. A right code stays usable.',
  },
  setPassword: {
    method: 'POST',
    path: '/auth/password',
    body: z.object({
      phone: phoneSchema,
      code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code.'),
      password: z.string().min(8, 'Use at least 8 characters.'),
    }),
    responses: { 200: z.object({ user: currentUserSchema }) },
    summary:
      'Choose a web password after proving the phone with the code. Sets the session cookie.',
  },
  signOut: {
    method: 'POST',
    path: '/auth/sign-out',
    body: c.noBody(),
    responses: { 204: c.noBody() },
  },
  me: {
    method: 'GET',
    path: '/auth/me',
    responses: { 200: currentUserSchema },
  },
});
