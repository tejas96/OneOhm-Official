import type { PersonProfile, PersonProfileInput } from '@oneohm/api-contracts';
import type { personProfiles } from '@oneohm/database';

export type ProfileRow = typeof personProfiles.$inferSelect;
type FirmInput = NonNullable<PersonProfileInput['firm']>;

/** The profile as the API shows it; the firm only while the person holds a reseller role. */
export function profileView(row: ProfileRow | undefined, isReseller: boolean): PersonProfile {
  const firm =
    isReseller && row && (row.firmName || row.firmCode || row.firmContactPerson || row.firmGstin)
      ? {
          name: row.firmName,
          code: row.firmCode,
          contactPerson: row.firmContactPerson,
          gstin: row.firmGstin,
        }
      : null;
  return {
    dateOfBirth: row?.dateOfBirth ?? null,
    gender: row?.gender ?? null,
    addressLine: row?.addressLine ?? null,
    city: row?.city ?? null,
    state: row?.state ?? null,
    pincode: row?.pincode ?? null,
    alternatePhone: row?.alternatePhoneE164 ?? null,
    joinedOn: row?.joinedOn ?? null,
    experienceYears: row?.experienceYears ?? null,
    profession: row?.profession ?? null,
    firm,
  };
}

/** True when the firm part of an edit sets anything (null or all-blank only clears). */
export const setsFirm = (firm: PersonProfileInput['firm']): firm is FirmInput =>
  !!firm && Object.values(firm).some((value) => value !== null && value !== undefined);

const pick = <T>(value: T | undefined) => (value === undefined ? {} : { value });

/** The person_profiles columns an edit touches; a missing key keeps the saved value. */
export function profileColumns(input: PersonProfileInput): Partial<ProfileRow> {
  const out: Partial<ProfileRow> = {};
  const set = <K extends keyof ProfileRow>(key: K, given: { value?: ProfileRow[K] }) => {
    if ('value' in given) out[key] = given.value as ProfileRow[K];
  };
  set('dateOfBirth', pick(input.dateOfBirth));
  set('gender', pick(input.gender));
  set('addressLine', pick(input.addressLine));
  set('city', pick(input.city));
  set('state', pick(input.state));
  set('pincode', pick(input.pincode));
  set('alternatePhoneE164', pick(input.alternatePhone));
  set('joinedOn', pick(input.joinedOn));
  set('experienceYears', pick(input.experienceYears));
  set('profession', pick(input.profession));
  if (input.firm === null) {
    Object.assign(out, {
      firmName: null,
      firmCode: null,
      firmContactPerson: null,
      firmGstin: null,
    });
  } else if (input.firm) {
    set('firmName', pick(input.firm.name));
    set('firmCode', pick(input.firm.code));
    set('firmContactPerson', pick(input.firm.contactPerson));
    set('firmGstin', pick(input.firm.gstin));
  }
  return out;
}
