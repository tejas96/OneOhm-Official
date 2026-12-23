import type { AddressPlace } from '@oneohm/api-contracts';
import { describe, expect, it } from 'vitest';
import { withPickedAddress } from './picked-address';

const typed = {
  addressLine: 'hotel pearl',
  city: 'Sangli',
  district: 'Sangli',
  state: 'Maharashtra',
  pincode: '416416',
};
const place: AddressPlace = {
  addressLine: 'Sangli - Miraj Rd, near hotel pearl, Vijaynagar',
  city: 'Miraj',
  district: 'Sangli',
  state: 'Maharashtra',
  pincode: '416415',
  point: null,
};
const hotel = { placeId: 'p', main: 'Hotel Pearl', secondary: 'Sangli', named: true };

describe('withPickedAddress', () => {
  it('fills every box, with the name of the building first', () => {
    expect(withPickedAddress(typed, hotel, place)).toEqual({
      addressLine: 'Hotel Pearl, Sangli - Miraj Rd, near hotel pearl, Vijaynagar',
      city: 'Miraj',
      district: 'Sangli',
      state: 'Maharashtra',
      pincode: '416415',
    });
  });
  it('does not write a name twice, and adds no name to a road', () => {
    const yard = { ...place, addressLine: 'Market yard, plot no 26' };
    expect(withPickedAddress(typed, { ...hotel, main: 'Market Yard' }, yard).addressLine).toBe(
      'Market yard, plot no 26',
    );
    const lane = { ...hotel, main: '5th Lane', named: false };
    expect(
      withPickedAddress(typed, lane, { ...place, addressLine: '5th Ln, Rajarampuri' }).addressLine,
    ).toBe('5th Ln, Rajarampuri');
  });
  it('keeps the town typed when Google only knows the joined name', () => {
    const joined = { ...place, city: 'Sangli Miraj Kupwad' };
    expect(withPickedAddress(typed, hotel, joined).city).toBe('Sangli');
    expect(withPickedAddress({ ...typed, city: 'Pune' }, hotel, joined).city).toBe(
      'Sangli Miraj Kupwad',
    );
    expect(withPickedAddress(typed, hotel, { ...place, city: null }).city).toBe('Sangli');
  });
  it('clears an old PIN code when the new address has none', () => {
    expect(withPickedAddress(typed, hotel, { ...place, pincode: null }).pincode).toBe('');
  });
  it('keeps the words of the list when the place cannot be read', () => {
    expect(withPickedAddress(typed, hotel, null)).toEqual({
      ...typed,
      addressLine: 'Hotel Pearl, Sangli',
    });
  });
});
