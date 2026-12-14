import { cleanDigits, isValidAadhaar, lastFour, maskAadhaar } from '@oneohm/domain';
import { invalid } from '../../common/http/errors';
import type { FieldCipher } from '../people/identity/field-cipher';

export interface AadhaarColumns {
  readonly aadhaarEnc: string | null;
  readonly aadhaarLast4: string | null;
}

/**
 * The saved columns for a typed Aadhaar (spec 2026-12-09 §1): sealed with the people key
 * and the last four kept for display. A blank clears both; a wrong number is refused.
 */
export function aadhaarColumns(typed: string, cipher: FieldCipher): AadhaarColumns {
  const digits = cleanDigits(typed);
  if (digits === '') return { aadhaarEnc: null, aadhaarLast4: null };
  if (!isValidAadhaar(digits))
    throw invalid('Enter the 12-digit Aadhaar number exactly as on the card.', {
      aadhaar: 'Enter the 12-digit Aadhaar number exactly as on the card.',
    });
  return { aadhaarEnc: cipher.seal(digits), aadhaarLast4: lastFour(digits) };
}

/** `XXXX XXXX 1234`, or null when none is saved. Never more than the last four. */
export const aadhaarMasked = (last4: string | null | undefined): string | null =>
  last4 ? maskAadhaar(last4) : null;

/** The saved number in full, or null when none is saved. */
export const openAadhaar = (sealed: string | null | undefined, cipher: FieldCipher) =>
  sealed ? cipher.open(sealed) : null;

/** "1234 5678 9012", as printed on the Work Completion Report. */
export const spacedAadhaar = (digits: string): string =>
  cleanDigits(digits)
    .replace(/(\d{4})(?=\d)/g, '$1 ')
    .trim();
