import type { Person } from '@oneohm/api-contracts';
import { describe, expect, it } from 'vitest';
import { workDraftFrom } from './capacity/work-draft';
import { type PersonEdit, personChanges } from './edit-person-changes';
import { draftFrom } from './person-draft';
import { profileDraftFrom } from './profile/profile-draft';

const person = {
  id: 'p1',
  fullName: 'Rohit Sales',
  email: null,
  phone: '+919000000001',
  employeeCode: null,
  designation: 'Executive',
  onLeave: false,
  roles: [{ id: 'r1', key: 'sales', name: 'Sales', kind: 'staff' }],
  skills: ['survey'],
  personalTaskLimit: null,
  tracking: null,
  base: null,
  monthlyPayPaise: 2_500_000,
} as unknown as Person;

const opened = (): PersonEdit => ({
  draft: draftFrom(person),
  profile: profileDraftFrom(person),
  onLeave: person.onLeave,
  skills: person.skills,
  work: workDraftFrom(person),
  pay: person.monthlyPayPaise,
});

describe('personChanges', () => {
  it('sends nothing for a sheet that was not touched', () => {
    expect(personChanges(opened(), person, false)).toEqual({ profile: {} });
  });

  it('sends only the designation when only that changed, never the email the sheet opened with', () => {
    const edit = opened();
    const body = personChanges(
      { ...edit, draft: { ...edit.draft, designation: 'Manager' } },
      person,
      false,
    );
    expect(body).toEqual({ designation: 'Manager', profile: {} });
  });

  it('sends a cleared detail, a new role and a new pay', () => {
    const edit = opened();
    const body = personChanges(
      { ...edit, draft: { ...edit.draft, phone: '', roleIds: ['r1', 'r2'] }, pay: null },
      person,
      false,
    );
    expect(body).toEqual({
      phone: null,
      roleIds: ['r1', 'r2'],
      monthlyPayPaise: null,
      profile: {},
    });
  });

  it('leaves pay out for someone who may not change it', () => {
    expect(personChanges({ ...opened(), pay: undefined }, person, false)).toEqual({ profile: {} });
  });
});
