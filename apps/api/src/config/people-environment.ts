import { z } from 'zod';

/** 32 bytes, base64: `openssl rand -base64 32`. */
const isKey = (value: string) => Buffer.from(value, 'base64').length === 32;

/** People settings (spec 2026-12-07 staff profile fields). */
export const peopleEnvironmentShape = {
  /**
   * Encrypts staff Aadhaar, PAN and bank account numbers at rest (AES-256-GCM). Required in
   * production; elsewhere a fixed development key is used, with a warning.
   */
  PEOPLE_ENCRYPTION_KEY: z
    .string()
    .refine(isKey, 'Use 32 random bytes in base64: openssl rand -base64 32.')
    .optional(),
} as const;

type Raw = Readonly<Record<string, unknown>>;

/** The real server never starts without the key: identity numbers would be unreadable. */
export function peopleProductionIssues(env: Raw): (readonly [string, string])[] {
  return env.PEOPLE_ENCRYPTION_KEY
    ? []
    : [['PEOPLE_ENCRYPTION_KEY', 'Set a key in production: it encrypts Aadhaar, PAN and bank.']];
}
