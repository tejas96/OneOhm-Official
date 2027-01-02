import { describe, expect, it } from 'vitest';
import { DEFAULT_ROLES } from '../identity';
import { departmentsOfRoles, isKnowledgeDepartment } from './departments';

describe('departmentsOfRoles', () => {
  it('gives each department once, whatever the number of roles', () => {
    expect(departmentsOfRoles(['sales', 'marketing'])).toEqual(['sales']);
    expect(departmentsOfRoles(['liaisoning', 'loan', 'accounts'])).toEqual(['discom', 'finance']);
  });

  it('gives nothing for a role the owner made, and never Using OneOhm', () => {
    expect(departmentsOfRoles(['my_own_role'])).toEqual([]);
    expect(departmentsOfRoles(DEFAULT_ROLES.map((role) => role.key))).not.toContain('using_oneohm');
  });

  it('is not fooled by names every object has', () => {
    expect(departmentsOfRoles(['constructor', 'toString'])).toEqual([]);
  });
});

describe('isKnowledgeDepartment', () => {
  it('knows the eight departments only', () => {
    expect(isKnowledgeDepartment('team_hr')).toBe(true);
    expect(isKnowledgeDepartment('marketing')).toBe(false);
  });
});
