// Pure old → new rules for Step 14 (customers, sites, leads). Owner decisions:
// docs/migration/specs/customers-decisions.md. No database access here.
import { createCipheriv, randomBytes } from 'node:crypto';
import { consumerNumberProblem, normalizeConsumerNumber } from '@oneohm/domain';
import { capitalise } from './catalog-map.js';
import { tidy } from './shared.js';

export type LeadStage = 'new' | 'contacted' | 'survey_scheduled' | 'quoted' | 'won' | 'lost';

/** Stage from what the old site shows, strongest first (gap register, Step 14). */
export function leadStage(s: {
  readonly hasProject: boolean;
  readonly lost: boolean;
  readonly quoteSent: boolean;
  readonly surveyOrVisit: boolean;
  readonly anyQuote: boolean;
  readonly anyFollowup: boolean;
}): LeadStage {
  if (s.hasProject) return 'won';
  if (s.lost) return 'lost';
  if (s.quoteSent) return 'quoted';
  if (s.surveyOrVisit) return 'survey_scheduled';
  return s.anyQuote || s.anyFollowup ? 'contacted' : 'new';
}

/** Old free-text source → the new list; the original words always go into the notes. */
export function leadSource(raw: string | null): string {
  const s = (raw ?? '').trim().toLowerCase();
  if (s === 'referral') return 'referral';
  if (s === 'website') return 'website';
  if (s === 'reseller') return 'reseller';
  if (s.startsWith('director')) return 'employee';
  return 'manual';
}

const LOST: Record<string, string> = {
  customer_dropped: 'not_interested',
  lost_to_competitor: 'competitor',
  not_reachable: 'no_response',
  customer_defaulted: 'finance',
  lost_on_price: 'price',
  other: 'other',
};
export const lostReasonKey = (raw: string | null) => LOST[raw ?? ''] ?? 'other';

/** District from the PIN code's first four digits; the old app had no district. */
const DISTRICT_BY_PIN: Record<string, string> = {
  '4160': 'Kolhapur',
  '4161': 'Kolhapur',
  '4162': 'Kolhapur',
  '4163': 'Sangli',
  '4164': 'Sangli',
  '4153': 'Sangli',
  '4154': 'Sangli',
  '4150': 'Satara',
  '4151': 'Satara',
  '4152': 'Satara',
  '4128': 'Satara',
};
export function district(pincode: string | null, city: string): { name: string; guessed: boolean } {
  const known = DISTRICT_BY_PIN[(pincode ?? '').slice(0, 4)];
  return known ? { name: known, guessed: false } : { name: city, guessed: true };
}

export const state = (raw: string | null) =>
  !raw || /^\s*mah/i.test(raw) ? 'Maharashtra' : capitalise(tidy(raw) ?? 'Maharashtra');

export const subsidyCategory = (type: string | null) =>
  type === 'residential' || !type
    ? 'individual'
    : type === 'residential_apartment'
      ? 'society'
      : 'commercial';

export const phase = (raw: string | null) =>
  raw === 'single_phase' ? 'single' : raw === 'three_phase' ? 'three' : null;

/** A word typed in capitals ("KALANTRE") reads as "Kalantre"; initials ("A", "B.") stay. */
const unshout = (word: string) =>
  /^[A-Z][A-Z.'-]+$/.test(word) && /[A-Z]{2}/.test(word) ? word.toLowerCase() : word;

/** Owner: Capital Each Word (also after ".", "-" and "'"), for names typed in capitals too. */
export const fullName = (...parts: (string | null)[]) =>
  parts
    .map((part) => tidy(part ?? undefined))
    .filter(Boolean)
    .join(' ')
    .split(' ')
    .map(unshout)
    .join(' ')
    .replace(/(^|[\s.'-])(\p{Ll})/gu, (_, gap: string, c: string) => gap + c.toUpperCase()) ||
  'Unnamed';

const BANKS: Record<string, string> = {
  sbi: 'State Bank of India',
  bob: 'Bank of Baroda',
  canara: 'Canara Bank',
  bajaj_finance: 'Bajaj Finance',
  rajarambapu: 'Rajarambapu Sahakari Bank',
};
export const bankName = (raw: string | null) =>
  raw ? (BANKS[raw.trim().toLowerCase()] ?? capitalise(tidy(raw) ?? raw)) : null;

// Verhoeff tables (the same check the app runs on Aadhaar).
const D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];
const P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];
export function aadhaarValid(digits: string): boolean {
  if (!/^[2-9]\d{11}$/.test(digits)) return false;
  let c = 0;
  [...digits].reverse().forEach((ch, i) => {
    c = D[c]?.[P[i % 8]?.[Number(ch)] ?? 0] ?? 0;
  });
  return c === 0;
}

/** AES-256-GCM in the app's `v1.<iv>.<tag>.<data>` format (FieldCipher.seal). */
export function seal(plain: string, base64Key: string): string {
  const key = Buffer.from(base64Key, 'base64');
  if (key.length !== 32) throw new Error('PEOPLE_ENCRYPTION_KEY must be 32 bytes in base64.');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return ['v1', iv, cipher.getAuthTag(), data]
    .map((part) => (typeof part === 'string' ? part : part.toString('base64url')))
    .join('.');
}

/** The app's development key (apps/api field-cipher.ts), only for local practice targets. */
export const DEVELOPMENT_KEY = Buffer.alloc(32, 'oneohm-local-people-key').toString('base64');

/**
 * A site name no other site of the customer has: the new app refuses to save two of one name.
 * `taken` holds the names so far, in small letters.
 */
export function freeLabel(label: string, taken: Set<string>): string {
  const name = label.trim();
  let free = name;
  for (let next = 2; taken.has(free.toLowerCase()); next += 1) free = `${name} ${next}`;
  taken.add(free.toLowerCase());
  return free;
}

/** The consumer number as the new app saves it; one it would refuse comes back as `wrong`. */
export function consumerNumber(raw: string | null): {
  number: string | null;
  wrong: string | null;
} {
  const typed = raw?.trim();
  if (!typed) return { number: null, wrong: null };
  const number = normalizeConsumerNumber(typed);
  return consumerNumberProblem(number) ? { number: null, wrong: typed } : { number, wrong: null };
}

/** The new app wants an address of 3 letters or more; a shorter one gets its city. */
const SHORTEST_ADDRESS = 3;
export function addressLine(address: string | null, city: string): string {
  if (address && address.length >= SHORTEST_ADDRESS) return address;
  if (address) return `${address}, ${city}`;
  return city.length >= SHORTEST_ADDRESS ? city : `${city}, address not recorded`;
}
