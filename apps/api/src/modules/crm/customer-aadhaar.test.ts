import { describe, expect, it } from 'vitest';
import { FieldCipher } from '../people/identity/field-cipher';
import { aadhaarColumns, aadhaarMasked, openAadhaar, spacedAadhaar } from './customer-aadhaar';

const cipher = new FieldCipher(Buffer.alloc(32, 7).toString('base64'));

describe('customer Aadhaar', () => {
  it('seals a valid number and keeps only the last four in clear', () => {
    const columns = aadhaarColumns('2341 2341-2346', cipher);
    expect(columns.aadhaarLast4).toBe('2346');
    expect(columns.aadhaarEnc).not.toContain('234123412346');
    expect(openAadhaar(columns.aadhaarEnc, cipher)).toBe('234123412346');
  });

  it('clears both columns for a blank', () => {
    expect(aadhaarColumns('  ', cipher)).toEqual({ aadhaarEnc: null, aadhaarLast4: null });
    expect(openAadhaar(null, cipher)).toBeNull();
  });

  it('refuses a wrong check digit, a short number and one starting with 1', () => {
    for (const typed of ['234123412345', '23412341234', '134123412346'])
      expect(() => aadhaarColumns(typed, cipher)).toThrow(/12-digit Aadhaar/);
  });

  it('masks to the last four and prints the full number in fours', () => {
    expect(aadhaarMasked('2346')).toBe('XXXX XXXX 2346');
    expect(aadhaarMasked(null)).toBeNull();
    expect(spacedAadhaar('234123412346')).toBe('2341 2341 2346');
  });
});
