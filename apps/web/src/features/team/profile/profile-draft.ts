import type { Person, PersonProfileInput, Role } from '@oneohm/api-contracts';
import {
  cleanCode,
  DEFAULT_PROFILE_STATE,
  type Gender,
  isValidGstin,
  profileProblems,
} from '@oneohm/domain';
import { ApiError } from '@/lib/api/api-error';

/** What the Personal and Reseller firm sections hold while typing. */
export interface ProfileDraft {
  readonly dateOfBirth: string;
  readonly gender: Gender | '';
  readonly addressLine: string;
  readonly city: string;
  readonly state: string;
  readonly pincode: string;
  readonly alternatePhone: string;
  readonly joinedOn: string;
  readonly experienceYears: string;
  readonly profession: string;
  readonly firmName: string;
  readonly firmCode: string;
  readonly firmContactPerson: string;
  readonly firmGstin: string;
}

export const EMPTY_PROFILE: ProfileDraft = {
  dateOfBirth: '',
  gender: '',
  addressLine: '',
  city: '',
  state: DEFAULT_PROFILE_STATE,
  pincode: '',
  alternatePhone: '',
  joinedOn: '',
  experienceYears: '',
  profession: '',
  firmName: '',
  firmCode: '',
  firmContactPerson: '',
  firmGstin: '',
};

export function profileDraftFrom(person: Person): ProfileDraft {
  const profile = person.profile;
  if (!profile) return EMPTY_PROFILE;
  return {
    dateOfBirth: profile.dateOfBirth ?? '',
    gender: profile.gender ?? '',
    addressLine: profile.addressLine ?? '',
    city: profile.city ?? '',
    state: profile.state ?? DEFAULT_PROFILE_STATE,
    pincode: profile.pincode ?? '',
    alternatePhone: profile.alternatePhone ?? '',
    joinedOn: profile.joinedOn ?? '',
    experienceYears: profile.experienceYears === null ? '' : String(profile.experienceYears),
    profession: profile.profession ?? '',
    firmName: profile.firm?.name ?? '',
    firmCode: profile.firm?.code ?? '',
    firmContactPerson: profile.firm?.contactPerson ?? '',
    firmGstin: profile.firm?.gstin ?? '',
  };
}

/** Whether any ticked role is a reseller role: the firm section shows only then. */
export const ticksReseller = (roles: readonly Role[], roleIds: readonly string[]): boolean =>
  roles.some((role) => role.kind === 'reseller' && roleIds.includes(role.id));

const orNull = (value: string) => (value.trim() === '' ? null : value.trim());

/** Typed digits only ("98765 43210" → "9876543210"). */
const digitsOf = (value: string) => value.replace(/[\s-]+/g, '');

/** "98765 43210", "+91 98765 43210" → "+919876543210"; null when it is not an Indian mobile. */
export function mobileE164(value: string): string | null {
  const typed = digitsOf(value.trim());
  const match = /^(?:\+91)?([6-9]\d{9})$/.exec(typed);
  return match ? `+91${match[1]}` : null;
}

const experienceOf = (value: string): number | null =>
  value.trim() === '' ? null : Number(value.trim());

/**
 * The `profile` part of a create or update. Every personal key is sent (blank clears); the
 * firm goes only while a reseller role is ticked, so unticking hides it but keeps it saved.
 */
export function profileBodyFrom(draft: ProfileDraft, reseller: boolean): PersonProfileInput {
  return {
    dateOfBirth: orNull(draft.dateOfBirth),
    gender: draft.gender === '' ? null : draft.gender,
    addressLine: draft.addressLine,
    city: draft.city,
    state: draft.state,
    pincode: draft.pincode,
    alternatePhone: orNull(draft.alternatePhone),
    joinedOn: orNull(draft.joinedOn),
    experienceYears: experienceOf(draft.experienceYears),
    profession: draft.profession,
    ...(reseller
      ? {
          firm: {
            name: draft.firmName,
            code: draft.firmCode,
            contactPerson: draft.firmContactPerson,
            gstin: draft.firmGstin,
          },
        }
      : {}),
  };
}

/** Only the keys that differ from what was loaded, so an untouched profile is not re-saved. */
export function changedProfile(
  body: PersonProfileInput,
  loaded: PersonProfileInput,
): PersonProfileInput {
  const keys = Object.keys(body) as (keyof PersonProfileInput)[];
  return Object.fromEntries(
    keys
      .filter((key) => JSON.stringify(body[key]) !== JSON.stringify(loaded[key]))
      .map((key) => [key, body[key]]),
  );
}

/** A problem code for each field, keyed as the API keys its field errors (`profile.pincode`). */
export function profileDraftProblems(
  draft: ProfileDraft,
  context: { readonly mainPhone: string; readonly reseller: boolean; readonly today: string },
): Record<string, string> {
  const alternate = draft.alternatePhone.trim() === '' ? null : mobileE164(draft.alternatePhone);
  const found = profileProblems(
    {
      dateOfBirth: orNull(draft.dateOfBirth),
      joinedOn: orNull(draft.joinedOn),
      experienceYears: experienceOf(draft.experienceYears),
      pincode: orNull(draft.pincode),
      alternatePhone: alternate,
      mainPhone: mobileE164(context.mainPhone),
    },
    context.today,
  );
  const out: Record<string, string> = {};
  for (const [field, problem] of Object.entries(found)) out[`profile.${field}`] = problem;
  if (draft.alternatePhone.trim() !== '' && alternate === null)
    out['profile.alternatePhone'] = 'phone_invalid';
  const gstin = cleanCode(draft.firmGstin);
  if (context.reseller && gstin !== '' && !isValidGstin(gstin))
    out['profile.firm.gstin'] = 'gstin_invalid';
  return out;
}

/** A sentence for each problem code, via the team.profile.problems messages. */
export function problemMessages(
  problems: Readonly<Record<string, string>>,
  t: (key: string) => string,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(problems).map(([field, code]) => [field, t(`problems.${code}`)]),
  );
}

/**
 * A taken firm code comes back as a 409 without a field: puts the message on the Company
 * code box, so it shows there and not only above the Save button.
 */
export async function withFirmCodeField<T>(request: Promise<T>): Promise<T> {
  try {
    return await request;
  } catch (caught) {
    if (caught instanceof ApiError && caught.code === 'firm_code_taken') {
      throw new ApiError(caught.status, caught.message, caught.code, {
        ...caught.fieldErrors,
        'profile.firm.code': caught.message,
      });
    }
    throw caught;
  }
}
