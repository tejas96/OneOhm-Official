import { cleanCode, cleanDigits } from './identity-numbers';

/** The last four characters of a value, for the masked column. */
export const lastFour = (value: string): string => cleanCode(value).slice(-4);

/** `XXXX XXXX 1234`: only the last four digits of an Aadhaar number are ever shown. */
export function maskAadhaar(valueOrLast4: string): string {
  return `XXXX XXXX ${cleanDigits(valueOrLast4).slice(-4)}`;
}

/**
 * `XXXXX1234X`: the four digits of a PAN, the letters hidden. Takes the full PAN or the
 * four digits kept in the masked column.
 */
export function maskPan(valueOrDigits: string): string {
  const pan = cleanCode(valueOrDigits);
  const digits = pan.length === 10 ? pan.slice(5, 9) : pan.slice(-4);
  return `XXXXX${digits}X`;
}

/** The four digits a masked PAN shows (characters 6 to 9). */
export const panDigits = (pan: string): string => cleanCode(pan).slice(5, 9);
