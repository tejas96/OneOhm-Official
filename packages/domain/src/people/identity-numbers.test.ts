import { describe, expect, it } from 'vitest';
import {
  gstinMatchesPan,
  identityProblems,
  isValidAadhaar,
  isValidPincode,
  panInGstin,
} from './identity-numbers';
import { maskAadhaar, maskPan, panDigits } from './masking';
import { verhoeffDigit, verhoeffValid } from './verhoeff';

describe('Verhoeff', () => {
  it('knows the textbook example 236', () => {
    expect(verhoeffDigit('23')).toBe(6);
    expect(verhoeffValid('236')).toBe(true);
    expect(verhoeffValid('237')).toBe(false);
  });
});

describe('Aadhaar', () => {
  it('accepts 12 digits with the right check digit, spaces or not', () => {
    expect(isValidAadhaar('234123412346')).toBe(true);
    expect(isValidAadhaar('2341 2341 2346')).toBe(true);
  });
  it('refuses a wrong digit, a swap, a short number and a leading 0 or 1', () => {
    expect(isValidAadhaar('234123412347')).toBe(false);
    expect(isValidAadhaar('243123412346')).toBe(false);
    expect(isValidAadhaar('23412341234')).toBe(false);
    expect(isValidAadhaar(`1${'23412341234'}`)).toBe(false);
  });
});

describe('pincode', () => {
  it('wants 6 digits not starting with 0', () => {
    expect(isValidPincode('416416')).toBe(true);
    expect(isValidPincode('016416')).toBe(false);
    expect(isValidPincode('41641')).toBe(false);
    expect(isValidPincode('41641a')).toBe(false);
  });
});

describe('GSTIN and PAN', () => {
  it('finds the PAN inside a GSTIN and compares it', () => {
    expect(panInGstin('27aaeco5032b1zw')).toBe('AAECO5032B');
    expect(gstinMatchesPan('27AAECO5032B1ZW', 'aaeco5032b')).toBe(true);
    expect(gstinMatchesPan('27AAECO5032B1ZW', 'ABCDE1234F')).toBe(false);
    expect(gstinMatchesPan('27AAECO5032B1ZW', null)).toBe(true);
  });

  it('reports each problem by field', () => {
    expect(identityProblems({ aadhaar: '234123412346', pan: 'AAECO5032B' })).toEqual({});
    expect(identityProblems({ aadhaar: '234123412347' })).toEqual({ aadhaar: 'aadhaar_invalid' });
    expect(identityProblems({ pan: 'ABCD1234F' })).toEqual({ pan: 'pan_invalid' });
    expect(identityProblems({ gstin: '27AAECO5032B1ZX' })).toEqual({ gstin: 'gstin_invalid' });
    expect(identityProblems({ gstin: '27AAECO5032B1ZW', pan: 'ABCDE1234F' })).toEqual({
      gstin: 'gstin_pan',
    });
    expect(identityProblems({ gstin: '27AAECO5032B1ZW', pan: 'AAECO5032B' })).toEqual({});
  });
});

describe('masking', () => {
  it('shows only the last four Aadhaar digits', () => {
    expect(maskAadhaar('234123412346')).toBe('XXXX XXXX 2346');
    expect(maskAadhaar('2346')).toBe('XXXX XXXX 2346');
  });
  it('shows only the four PAN digits', () => {
    expect(maskPan('ABCDE1234F')).toBe('XXXXX1234X');
    expect(maskPan(panDigits('ABCDE1234F'))).toBe('XXXXX1234X');
  });
});
