import type { PersonPatch } from './person-fields';

export interface SignInDetails {
  readonly email: string | null;
  readonly phone: string | null;
  readonly employeeCode: string | null;
}

const key = (value: string | null) => (value ?? '').trim().toLowerCase();

/**
 * Whether an edit changes how a person signs in: the names they sign in with, or their
 * password. Codes go to the mobile number, so whoever sets it can sign in as that person;
 * the same value sent again is no change.
 */
export function changesSignIn(patch: PersonPatch, saved: SignInDetails): boolean {
  const differs = (next: string | null | undefined, before: string | null) =>
    next !== undefined && key(next) !== key(before);
  return (
    patch.requireNewPassword === true ||
    differs(patch.email, saved.email) ||
    differs(patch.phone, saved.phone) ||
    differs(patch.employeeCode, saved.employeeCode)
  );
}
