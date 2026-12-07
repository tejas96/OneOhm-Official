import { isValidGstin } from '../finance/gst-states';
import { isValidPan } from '../finance/tds';
import { verhoeffValid } from './verhoeff';

/**
 * The rules for a person's identity numbers (spec 2026-12-07 staff profile fields). The
 * server and every screen use these, so what saves is what the forms accept.
 */

/** Typed digits: spaces and dashes dropped. */
export const cleanDigits = (value: string): string => value.replace(/[\s-]+/g, '');

/** Typed codes (PAN, GSTIN, IFSC): spaces dropped, upper case. */
export const cleanCode = (value: string): string => value.replace(/\s+/g, '').toUpperCase();

/** 12 digits, never starting with 0 or 1, with a correct Verhoeff check digit. */
export function isValidAadhaar(value: string): boolean {
  const digits = cleanDigits(value);
  return /^[2-9]\d{11}$/.test(digits) && verhoeffValid(digits);
}

/** An Indian postal code: 6 digits, the first not 0. */
export function isValidPincode(value: string): boolean {
  return /^[1-9]\d{5}$/.test(cleanDigits(value));
}

/** The PAN inside a GSTIN (characters 3 to 12). */
export const panInGstin = (gstin: string): string => cleanCode(gstin).slice(2, 12);

/** True unless both are given and the GSTIN carries a different PAN. */
export function gstinMatchesPan(
  gstin: string | null | undefined,
  pan: string | null | undefined,
): boolean {
  if (!gstin || !pan) return true;
  return panInGstin(gstin) === cleanCode(pan);
}

export type IdentityField = 'aadhaar' | 'pan' | 'gstin';

export type IdentityProblem = 'aadhaar_invalid' | 'pan_invalid' | 'gstin_invalid' | 'gstin_pan';

/** Plain English for each problem; screens translate the code, the server uses this. */
export const IDENTITY_PROBLEM_TEXT: Readonly<Record<IdentityProblem, string>> = {
  aadhaar_invalid: 'Enter the 12-digit Aadhaar number exactly as on the card.',
  pan_invalid: 'Enter a valid PAN, like ABCDE1234F.',
  gstin_invalid: 'Enter a valid 15-character GSTIN, like 27ABCDE1234F1Z0.',
  gstin_pan: 'The PAN inside this GSTIN does not match the PAN.',
};

export interface IdentityInput {
  readonly aadhaar?: string | null | undefined;
  readonly pan?: string | null | undefined;
  readonly gstin?: string | null | undefined;
}

/** Every problem with what was typed, by field. Blank values are not judged. */
export function identityProblems(
  input: IdentityInput,
): Partial<Record<IdentityField, IdentityProblem>> {
  const out: Partial<Record<IdentityField, IdentityProblem>> = {};
  if (input.aadhaar && !isValidAadhaar(input.aadhaar)) out.aadhaar = 'aadhaar_invalid';
  if (input.pan && !isValidPan(cleanCode(input.pan))) out.pan = 'pan_invalid';
  if (input.gstin) {
    if (!isValidGstin(cleanCode(input.gstin))) out.gstin = 'gstin_invalid';
    else if (!out.pan && !gstinMatchesPan(input.gstin, input.pan)) out.gstin = 'gstin_pan';
  }
  return out;
}
