import { GENDERS, isValidGstin } from '@oneohm/domain';
import { z } from 'zod';
import {
  calendarDateSchema,
  idSchema,
  instantSchema,
  phoneSchema,
  photoUrlSchema,
} from '../common/primitives';
import { refineBank } from './bank-details.schema';
import { userRefSchema } from './crm.schema';

export const genderSchema = z.enum(GENDERS);

/** Typed text: trimmed; blank means "clear it". */
const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use at most ${max} characters.`)
    .transform((value) => (value === '' ? null : value))
    .nullable()
    .optional();

const code = (pattern: RegExp, message: string) =>
  z
    .string()
    .transform((value) => value.replace(/\s+/g, '').toUpperCase())
    .refine((value) => value === '' || pattern.test(value), message)
    .transform((value) => (value === '' ? null : value));

export const gstinInputSchema = code(/^.{15}$/, 'A GSTIN has 15 characters.').refine(
  (value) => value === null || isValidGstin(value),
  'Enter a valid 15-character GSTIN, like 27ABCDE1234F1Z0.',
);

/** A reseller's firm (only for people with a reseller role). */
export const resellerFirmSchema = z.object({
  name: z.string().nullable(),
  code: z.string().nullable(),
  contactPerson: z.string().nullable(),
  gstin: z.string().nullable(),
});
export type ResellerFirm = z.infer<typeof resellerFirmSchema>;

/**
 * A person's personal details (spec 2026-12-07). Date of birth, gender and address are left
 * out for anyone but people.manage holders and the person themself.
 */
export const personProfileSchema = z.object({
  dateOfBirth: calendarDateSchema.nullable().optional(),
  gender: genderSchema.nullable().optional(),
  addressLine: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  state: z.string().nullable().optional(),
  pincode: z.string().nullable().optional(),
  /** Emergency contact, E.164; seen by whoever sees the main phone. */
  alternatePhone: z.string().nullable(),
  /** First day with the company ("with us since"). */
  joinedOn: calendarDateSchema.nullable(),
  experienceYears: z.number().int().nullable(),
  profession: z.string().nullable(),
  /** The reseller firm; null when none is saved or the person holds no reseller role. */
  firm: resellerFirmSchema.nullable(),
});
export type PersonProfile = z.infer<typeof personProfileSchema>;

/**
 * Edits to the personal details; a missing key keeps the saved value, null or blank clears
 * it. Age, joining day and the alternate phone are checked on the server against today.
 * `firm` is refused unless the person holds a reseller role after the change.
 */
export const personProfileInputSchema = z.object({
  dateOfBirth: calendarDateSchema.nullable().optional(),
  gender: genderSchema.nullable().optional(),
  addressLine: text(200),
  city: text(80),
  state: text(60),
  pincode: code(/^[1-9]\d{5}$/, 'Enter the 6-digit pincode.')
    .nullable()
    .optional(),
  alternatePhone: phoneSchema.nullable().optional(),
  joinedOn: calendarDateSchema.nullable().optional(),
  experienceYears: z.number().int().min(0).max(60).nullable().optional(),
  profession: text(80),
  firm: z
    .object({
      name: text(120),
      code: text(30),
      contactPerson: text(80),
      gstin: gstinInputSchema.nullable().optional(),
    })
    .nullable()
    .optional(),
});
export type PersonProfileInput = z.infer<typeof personProfileInputSchema>;

/** Aadhaar, PAN and the salary bank account, masked (people.identity holders only). */
export const personIdentitySchema = z.object({
  userId: idSchema,
  /** `XXXX XXXX 1234` masked, or the full number from reveal. */
  aadhaar: z.string().nullable(),
  /** `XXXXX1234X` masked, or the full PAN from reveal. */
  pan: z.string().nullable(),
  /** `•••• 1234` masked, or the full number from reveal. */
  bankAccountNumber: z.string().nullable(),
  bankAccountName: z.string().nullable(),
  bankIfsc: z.string().nullable(),
  bankName: z.string().nullable(),
  gstin: z.string().nullable(),
  /** True for the reveal answer (full numbers); false for the masked view. */
  revealed: z.boolean(),
  updatedAt: instantSchema.nullable(),
  updatedBy: userRefSchema.nullable(),
});
export type PersonIdentity = z.infer<typeof personIdentitySchema>;

const digits = z.string().transform((value) => value.replace(/[\s-]+/g, ''));

/**
 * Changes to Aadhaar, PAN and bank; a missing key keeps the saved value, null clears it. A
 * new account number is typed twice, as for vendors and crews.
 */
export const personIdentityInputSchema = z
  .object({
    aadhaar: digits.nullable().optional(),
    pan: code(/^[A-Z]{5}\d{4}[A-Z]$/, 'Enter a valid PAN, like ABCDE1234F.')
      .nullable()
      .optional(),
    bankAccountName: text(120),
    bankAccountNumber: digits.nullable().optional(),
    bankAccountNumberConfirm: digits.nullable().optional(),
    bankIfsc: z
      .string()
      .transform((value) => value.replace(/\s+/g, '').toUpperCase())
      .nullable()
      .optional(),
    bankName: text(120),
    gstin: gstinInputSchema.nullable().optional(),
  })
  .superRefine((body, ctx) => refineBank(body, ctx, false));
export type PersonIdentityInput = z.infer<typeof personIdentityInputSchema>;

/** A birthday or work anniversary for the Today card, today up to 7 days ahead. */
export const celebrationSchema = z.object({
  user: z.object({ id: idSchema, fullName: z.string(), photoUrl: photoUrlSchema }),
  kind: z.enum(['birthday', 'work_anniversary']),
  /** This year's day. */
  date: calendarDateSchema,
  /** 0 for today. */
  daysAway: z.number().int(),
  /** Years with the company; null for birthdays (age stays private). */
  years: z.number().int().nullable(),
});
export type Celebration = z.infer<typeof celebrationSchema>;

export const celebrationsSchema = z.object({
  today: calendarDateSchema,
  items: z.array(celebrationSchema),
});
export type Celebrations = z.infer<typeof celebrationsSchema>;

/** The photo after an upload or removal. */
export const personPhotoSchema = z.object({ photoUrl: z.string().nullable() });
