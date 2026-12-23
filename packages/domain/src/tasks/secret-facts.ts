import { maskAadhaar } from '../people/masking';

/**
 * Facts too personal to show or keep in plain text. They are stored sealed, every screen
 * gets the masked form, and only the report that prints them reads the full value.
 */
export const SECRET_FACTS = ['consumer_aadhaar_number'] as const;

export const isSecretFact = (key: string): boolean =>
  (SECRET_FACTS as readonly string[]).includes(key);

/** `XXXX XXXX 1234` for a secret fact, saved masked or not; any other fact as it is. */
export const shownFact = (key: string, value: string): string =>
  isSecretFact(key) && value.trim() !== '' ? maskAadhaar(value) : value;

const MASKED = /^X{4} X{4} \d{4}$/;

/**
 * What a form really changed: a secret that comes back masked was not typed again, so the
 * saved one stays.
 */
export const withoutMasked = (facts: Readonly<Record<string, string>>): Record<string, string> =>
  Object.fromEntries(
    Object.entries(facts).filter(
      ([key, value]) => !(isSecretFact(key) && MASKED.test(value.trim())),
    ),
  );
