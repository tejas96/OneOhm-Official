import { describe, expect, it } from 'vitest';
import { type ProfileRow, profileColumns, profileView, setsFirm } from './profile-view';

const row = {
  userId: 'u1',
  firmName: 'Sai Solar',
  firmCode: 'SAI01',
  firmContactPerson: null,
  firmGstin: null,
  city: 'Sangli',
} as unknown as ProfileRow;

describe('reseller firm', () => {
  it('shows the firm only while the person is a reseller, and keeps it otherwise', () => {
    expect(profileView(row, true).firm).toEqual({
      name: 'Sai Solar',
      code: 'SAI01',
      contactPerson: null,
      gstin: null,
    });
    expect(profileView(row, false).firm).toBeNull();
    expect(profileView(row, false).city).toBe('Sangli');
  });

  it('counts an all-blank firm as clearing, not setting', () => {
    expect(setsFirm({ name: null, code: null })).toBe(false);
    expect(setsFirm(null)).toBe(false);
    expect(setsFirm({ name: 'Sai Solar' })).toBe(true);
  });
});

describe('profileColumns', () => {
  it('touches only the keys given; null clears; a null firm clears all four', () => {
    expect(profileColumns({ city: 'Sangli', pincode: null })).toEqual({
      city: 'Sangli',
      pincode: null,
    });
    expect(profileColumns({ firm: null })).toEqual({
      firmName: null,
      firmCode: null,
      firmContactPerson: null,
      firmGstin: null,
    });
    expect(profileColumns({ firm: { code: 'SAI01' } })).toEqual({ firmCode: 'SAI01' });
  });
});
