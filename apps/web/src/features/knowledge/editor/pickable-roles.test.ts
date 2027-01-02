import type { Role } from '@oneohm/api-contracts';
import { describe, expect, it } from 'vitest';
import { pickableRoles } from './pickable-roles';

const role = (key: string, kind: string, archived = false) => ({ key, kind, archived }) as Role;
const all = [
  role('sales', 'staff'),
  role('reseller', 'reseller'),
  role('crew', 'partner'),
  role('old', 'staff', true),
];
const keys = (roles: readonly Role[]) => roles.map((one) => one.key);

describe('who a guide can be limited to', () => {
  it('only staff: the server refuses partners and resellers', () => {
    expect(keys(pickableRoles(all, []))).toEqual(['sales']);
  });

  it('an archived role stays while the guide still has it', () => {
    expect(keys(pickableRoles(all, ['old']))).toEqual(['sales', 'old']);
  });
});
