import type { Person } from '@oneohm/api-contracts';

export interface PersonDraft {
  readonly fullName: string;
  readonly email: string;
  readonly phone: string;
  readonly employeeCode: string;
  readonly designation: string;
  readonly roleIds: readonly string[];
}

export const EMPTY_PERSON: PersonDraft = {
  fullName: '',
  email: '',
  phone: '',
  employeeCode: '',
  designation: '',
  roleIds: [],
};

export function draftFrom(person: Person): PersonDraft {
  return {
    fullName: person.fullName,
    email: person.email ?? '',
    phone: person.phone ?? '',
    employeeCode: person.employeeCode ?? '',
    designation: person.designation ?? '',
    roleIds: person.roles.map((role) => role.id),
  };
}

const orNull = (value: string) => (value.trim() === '' ? null : value.trim());

/** The request body both forms send; blanks become "not set". */
export function bodyFrom(draft: PersonDraft) {
  return {
    fullName: draft.fullName,
    email: orNull(draft.email),
    phone: orNull(draft.phone),
    employeeCode: orNull(draft.employeeCode),
    designation: orNull(draft.designation),
    roleIds: [...draft.roleIds],
  };
}
