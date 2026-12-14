import { isValidPincode } from './identity-numbers';

/** The rules for a person's personal details (spec 2026-12-07 staff profile fields). */

export const GENDERS = ['female', 'male', 'other', 'prefer_not_to_say'] as const;
export type Gender = (typeof GENDERS)[number];

export const MIN_AGE = 16;
export const MAX_AGE = 80;
export const MAX_EXPERIENCE_YEARS = 60;
export const DEFAULT_PROFILE_STATE = 'Maharashtra';

/** Whole years from `from` to `on`, both `YYYY-MM-DD` (a birthday counts on the day). */
export function wholeYears(from: string, on: string): number {
  const years = Number(on.slice(0, 4)) - Number(from.slice(0, 4));
  return on.slice(5) >= from.slice(5) ? years : years - 1;
}

export type ProfileField =
  | 'dateOfBirth'
  | 'joinedOn'
  | 'experienceYears'
  | 'pincode'
  | 'alternatePhone';

export type ProfileProblem =
  | 'birth_future'
  | 'age_range'
  | 'joined_future'
  | 'experience_range'
  | 'pincode_invalid'
  | 'alternate_same';

/** Plain English for each problem; screens translate the code, the server uses this. */
export const PROFILE_PROBLEM_TEXT: Readonly<Record<ProfileProblem, string>> = {
  birth_future: 'The date of birth must be in the past.',
  age_range: `Age must be between ${MIN_AGE} and ${MAX_AGE}.`,
  joined_future: 'The joining date cannot be in the future.',
  experience_range: `Experience is whole years from 0 to ${MAX_EXPERIENCE_YEARS}.`,
  pincode_invalid: 'Enter the 6-digit pincode.',
  alternate_same: 'The alternate number must differ from the main mobile.',
};

export interface ProfileInput {
  readonly dateOfBirth?: string | null | undefined;
  readonly joinedOn?: string | null | undefined;
  readonly experienceYears?: number | null | undefined;
  readonly pincode?: string | null | undefined;
  readonly alternatePhone?: string | null | undefined;
  /** The person's main mobile, to compare with the alternate one. */
  readonly mainPhone?: string | null | undefined;
}

/** Every problem with the personal details, by field; `today` is the business day. */
export function profileProblems(
  input: ProfileInput,
  today: string,
): Partial<Record<ProfileField, ProfileProblem>> {
  const out: Partial<Record<ProfileField, ProfileProblem>> = {};
  if (input.dateOfBirth) {
    if (input.dateOfBirth >= today) out.dateOfBirth = 'birth_future';
    else {
      const age = wholeYears(input.dateOfBirth, today);
      if (age < MIN_AGE || age > MAX_AGE) out.dateOfBirth = 'age_range';
    }
  }
  if (input.joinedOn && input.joinedOn > today) out.joinedOn = 'joined_future';
  const experience = input.experienceYears;
  if (
    experience !== null &&
    experience !== undefined &&
    (!Number.isInteger(experience) || experience < 0 || experience > MAX_EXPERIENCE_YEARS)
  )
    out.experienceYears = 'experience_range';
  if (input.pincode && !isValidPincode(input.pincode)) out.pincode = 'pincode_invalid';
  if (input.alternatePhone && input.alternatePhone === input.mainPhone)
    out.alternatePhone = 'alternate_same';
  return out;
}
