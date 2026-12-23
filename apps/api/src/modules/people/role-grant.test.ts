import { describe, expect, it } from 'vitest';
import { archivedRolesNewlyGiven } from './role-grant';

describe('archivedRolesNewlyGiven', () => {
  const field = { id: 'r-field', name: 'Field crew', archived: true };
  const office = { id: 'r-office', name: 'Office', archived: false };

  it('refuses giving an archived role to someone who does not hold it', () => {
    expect(archivedRolesNewlyGiven([field, office], new Set())).toEqual(['Field crew']);
  });

  it('lets someone keep an archived role they already hold', () => {
    expect(archivedRolesNewlyGiven([field, office], new Set(['r-field']))).toEqual([]);
  });
});
