import { describe, expect, it } from 'vitest';
import { roleChange } from './role-change';

const sales = { name: 'Sales', description: 'Sells' };

describe('roleChange', () => {
  it('names the role and only the rights that changed', () => {
    expect(
      roleChange(sales, ['leads.view_all', 'leads.manage'], {
        capabilities: ['leads.manage', 'finance.view'],
      }),
    ).toEqual({
      role: 'Sales',
      rightsAdded: ['finance.view'],
      rightsRemoved: ['leads.view_all'],
    });
  });

  it('says a new name, and leaves out what stayed the same', () => {
    expect(
      roleChange(sales, ['leads.manage'], { name: 'Sales team', description: 'Sells' }),
    ).toEqual({ role: 'Sales', newName: 'Sales team' });
    expect(roleChange(sales, [], { archived: true })).toEqual({ role: 'Sales', archived: true });
  });
});
