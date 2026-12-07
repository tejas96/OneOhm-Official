import { CAPABILITIES, ROLE_KINDS } from '@oneohm/domain';
import { z } from 'zod';
import { calendarDateSchema, idSchema, photoUrlSchema } from '../common/primitives';
import { personProfileSchema } from './person-profile.schema';

export const capabilitySchema = z.enum(CAPABILITIES);
export const roleKindSchema = z.enum(ROLE_KINDS);

export const roleRefSchema = z.object({
  id: idSchema,
  key: z.string(),
  name: z.string(),
  kind: roleKindSchema,
});

export const currentUserSchema = z.object({
  id: idSchema,
  fullName: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  /** The broadest kind among the person's roles: staff > partner > reseller. */
  kind: roleKindSchema,
  roles: z.array(roleRefSchema),
  capabilities: z.array(capabilitySchema),
  /** Someone reports to this person (opens the live map without `people.manage`). */
  hasReports: z.boolean().optional(),
  photoUrl: photoUrlSchema,
});
export type CurrentUser = z.infer<typeof currentUserSchema>;

/** A person's home or base place, where travel is paid from when the day starts away from an office. */
export const personBaseSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  label: z.string().trim().max(120).nullable(),
});
export type PersonBase = z.infer<typeof personBaseSchema>;

export const personSchema = z.object({
  id: idSchema,
  fullName: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  employeeCode: z.string().nullable(),
  designation: z.string().nullable(),
  status: z.enum(['active', 'inactive']),
  onLeave: z.boolean(),
  /** Approved leave from today on, so a task's due day can be checked against it. */
  leaveRanges: z
    .array(z.object({ fromDate: calendarDateSchema, toDate: calendarDateSchema }))
    .default([]),
  roles: z.array(roleRefSchema),
  /** Skill keys the person holds (PRD 3.7). */
  skills: z.array(z.string()),
  openTasks: z.number().int(),
  /** Workload (PRD 3.12): the limit that applies (own or company default), null for none. */
  openTaskLimit: z.number().int().nullable(),
  /** The person's own limit, over the company default. */
  personalTaskLimit: z.number().int().nullable(),
  loadState: z.enum(['ok', 'full', 'over']),
  /** Location for this person over their roles and the company: on, off, or null to follow. */
  tracking: z.enum(['on', 'off']).nullable(),
  /** Where travel is paid from when the day starts away from an office (home), null when not saved. Left out for anyone but people.manage holders and the person themself. */
  base: personBaseSchema.nullable().optional(),
  /**
   * Monthly pay in paise for the month sheet's gross pay (Duty Day step 7); null when not set.
   * Left out for anyone but people.manage and finance holders and the person themself.
   */
  monthlyPayPaise: z.number().int().nullable().optional(),
  /** Who the person reports to (PRD 3.12); null for no one. */
  reportsTo: z.object({ id: idSchema, fullName: z.string(), photoUrl: photoUrlSchema }).nullable(),
  /** Whether they have signed in yet (last_active_at is set on the first sign-in). */
  invite: z.enum(['not_signed_in', 'signed_in']),
  /** What happened to the newest WhatsApp invite; null when none was queued. */
  inviteDelivery: z.enum(['sent', 'failed', 'queued']).nullable(),
  /** The invite sentence to copy, only while they have not signed in. */
  inviteText: z.string().nullable(),
  /** Whether WhatsApp invites are on (STAFF_INVITES); off, the admin copies the invite text. */
  invitesOn: z.boolean(),
  /** The day they left the team; null for current members. */
  leftOn: z.string().nullable(),
  photoUrl: photoUrlSchema,
  /** Personal details and the reseller firm (spec 2026-12-07); see personProfileSchema. */
  profile: personProfileSchema.optional(),
  /** Only with `?nearProjectId=`: lives in the site's pincode or city (assign dialog hint). */
  nearSite: z.boolean().optional(),
});
export type Person = z.infer<typeof personSchema>;

export const roleSchema = z.object({
  id: idSchema,
  key: z.string(),
  name: z.string(),
  kind: roleKindSchema,
  description: z.string(),
  system: z.boolean(),
  archived: z.boolean(),
  capabilities: z.array(capabilitySchema),
  memberCount: z.number().int(),
});
export type Role = z.infer<typeof roleSchema>;
