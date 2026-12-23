import { describe, expect, it } from 'vitest';
import { isCrewWork } from './crew-work';

describe('isCrewWork', () => {
  it('offers site work, and roles the owner added', () => {
    expect(isCrewWork({ key: 'ic_partner', kind: 'partner' })).toBe(true);
    expect(isCrewWork({ key: 'execution', kind: 'staff' })).toBe(true);
    expect(isCrewWork({ key: 'roof_welding', kind: 'staff' })).toBe(true);
  });

  it('hides desk work and resellers', () => {
    for (const key of ['super_admin', 'admin', 'hr', 'accounts', 'marketing', 'sales'])
      expect(isCrewWork({ key, kind: 'staff' })).toBe(false);
    expect(isCrewWork({ key: 'reseller', kind: 'reseller' })).toBe(false);
  });
});
