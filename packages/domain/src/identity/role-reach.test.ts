import { describe, expect, it } from 'vitest';
import type { Capability } from './capabilities';
import { DEFAULT_ROLES } from './default-roles';
import { rolesOutOfReach, signInOutOfReach } from './role-reach';

const hr = new Set<Capability>(['people.manage', 'people.view', 'leave.approve']);
const sales = { id: 'r-sales', name: 'Sales', capabilities: ['people.view'] as Capability[] };
const superAdmin = {
  id: 'r-super',
  name: 'Super Admin',
  capabilities: ['people.manage', 'roles.manage', 'settings.manage'] as Capability[],
};

describe('rolesOutOfReach', () => {
  it('reaches a role whose permissions the person already holds', () => {
    expect(rolesOutOfReach(hr, [sales])).toEqual([]);
  });

  it('does not reach a role with a permission the person does not hold', () => {
    expect(rolesOutOfReach(hr, [sales, superAdmin])).toEqual(['Super Admin']);
  });

  it('reaches any role for someone who manages roles', () => {
    const owner = new Set<Capability>([...hr, 'roles.manage']);
    expect(rolesOutOfReach(owner, [superAdmin])).toEqual([]);
  });
});

describe('signInOutOfReach', () => {
  const roles = DEFAULT_ROLES.map((role) => ({ ...role, id: role.key }));
  const held = new Set(DEFAULT_ROLES.find((role) => role.key === 'hr')?.capabilities);

  it('lets HR change the sign-in of crews, sellers and site staff', () => {
    const everyday = ['ic_partner', 'reseller', 'sales', 'marketing', 'execution', 'store', 'hr'];
    expect(
      signInOutOfReach(
        held,
        roles.filter((role) => everyday.includes(role.key)),
      ),
    ).toEqual([]);
  });

  it('keeps HR away from people with money, ID or settings rights', () => {
    expect(signInOutOfReach(held, roles)).toEqual([
      'Loan',
      'Liaisoning',
      'Accounts',
      'Admin',
      'Super Admin',
    ]);
  });
});
