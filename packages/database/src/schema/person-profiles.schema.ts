import { sql } from 'drizzle-orm';
import { integer, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { calendarDate, createdAt, instant, updatedAt, version } from './columns';
import { personGenderEnum } from './enums';
import { users } from './identity.schema';

/**
 * A person's personal details and, for resellers, their firm (spec 2026-12-07 staff profile
 * fields). One row per user, made on the first save. The firm stays when the reseller role
 * is taken away, so it shows again if the role comes back.
 */
export const personProfiles = pgTable(
  'person_profiles',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'cascade' }),
    dateOfBirth: calendarDate('date_of_birth'),
    /** An HR record only: no screen or message uses it. */
    gender: personGenderEnum('gender'),
    addressLine: text('address_line'),
    city: text('city'),
    state: text('state').default('Maharashtra'),
    pincode: text('pincode'),
    /** The emergency contact, an Indian mobile other than the main one. */
    alternatePhoneE164: text('alternate_phone_e164'),
    /** First day with the company ("with us since", work anniversaries). */
    joinedOn: calendarDate('joined_on'),
    experienceYears: integer('experience_years'),
    profession: text('profession'),
    /** Reseller firm: only meaningful while the person holds a reseller role. */
    firmName: text('firm_name'),
    firmCode: text('firm_code'),
    firmContactPerson: text('firm_contact_person'),
    firmGstin: text('firm_gstin'),
    version: version(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex('person_profiles_firm_code_unique')
      .on(table.firmCode)
      .where(sql`${table.firmCode} is not null`),
  ],
);

/**
 * A person's Aadhaar, PAN and salary bank account. The numbers are encrypted at rest
 * (AES-256-GCM with PEOPLE_ENCRYPTION_KEY); the `*_last4` columns hold what the masked view
 * shows (for a PAN, its four digits). Only people.identity holders see it, and every reveal
 * and change is in the audit log.
 */
export const personIdentity = pgTable('person_identity', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  aadhaarEnc: text('aadhaar_enc'),
  aadhaarLast4: text('aadhaar_last4'),
  panEnc: text('pan_enc'),
  panLast4: text('pan_last4'),
  bankAccountEnc: text('bank_account_enc'),
  bankAccountLast4: text('bank_account_last4'),
  bankIfsc: text('bank_ifsc'),
  bankName: text('bank_name'),
  bankHolderName: text('bank_holder_name'),
  gstin: text('gstin'),
  updatedByUserId: uuid('updated_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  updatedAt: instant('updated_at').notNull().defaultNow(),
});
