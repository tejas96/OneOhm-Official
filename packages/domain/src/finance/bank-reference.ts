/** Shorter than this, or with no digit, it is a word ("UPI", "NEFT"), not a bank's number. */
const SHORTEST = 6;

/**
 * What two typed references are compared by: letters and digits only, in small letters, so
 * "UTR 123-456" and "utr123456" are the same. Null when it is no real bank number, because
 * a word like "GPay" may stand on many payments.
 */
export function bankReferenceKey(reference: string | null | undefined): string | null {
  const key = (reference ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return key.length >= SHORTEST && /\d/.test(key) ? key : null;
}

/**
 * Bill and invoice numbers, at any length: "INV-77" and "inv 77" are the same. A mark between
 * two numbers stays, so "5-2" (the second part of bill 5) is not bill 52.
 */
export function paperNumberKey(number: string | null | undefined): string | null {
  const key = (number ?? '')
    .toLowerCase()
    .replace(/([0-9])[^a-z0-9]+(?=[0-9])/g, '$1~')
    .replace(/[^a-z0-9~]/g, '');
  return key.length > 0 ? key : null;
}
