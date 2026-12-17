// The key that locks Aadhaar numbers on the target. Live is reached through an SSH tunnel, so
// its address looks like 127.0.0.1: only the practice mark (see README) allows the app's
// development key, never the address.
import { createDecipheriv, createHash } from 'node:crypto';
import type pg from 'pg';
import { DEVELOPMENT_KEY } from './customer-map.js';
import { isPractice } from './guard.js';

const bytes = (base64Key: string) => Buffer.from(base64Key, 'base64');

/** The first 16 hex characters of SHA-256 over the key bytes: safe to show, unlike the key. */
export const keyFingerprint = (base64Key: string): string =>
  createHash('sha256').update(bytes(base64Key)).digest('hex').slice(0, 16);

/** The key set in PEOPLE_ENCRYPTION_KEY, or the development key on a practice copy only. */
export function chooseKey({
  practice,
  envKey,
}: {
  readonly practice: boolean;
  readonly envKey: string | undefined;
}): string {
  if (envKey && bytes(envKey).length !== 32) {
    throw new Error('PEOPLE_ENCRYPTION_KEY must be 32 bytes in base64.');
  }
  if (envKey && !practice && bytes(envKey).equals(bytes(DEVELOPMENT_KEY))) {
    throw new Error(
      'This database has no practice mark, so the development key may not lock its Aadhaar numbers. Set PEOPLE_ENCRYPTION_KEY to the server key.',
    );
  }
  if (envKey) return envKey;
  if (practice) return DEVELOPMENT_KEY;
  throw new Error(
    'This database has no practice mark. Set PEOPLE_ENCRYPTION_KEY to the server key.',
  );
}

/** Whether `base64Key` opens a value in the app's `v1.<iv>.<tag>.<data>` format. */
export function keyOpens(locked: string, base64Key: string): boolean {
  const [version, iv, tag, data, ...rest] = locked.split('.');
  if (version !== 'v1' || !iv || !tag || !data || rest.length) return false;
  try {
    const decipher = createDecipheriv(
      'aes-256-gcm',
      Buffer.from(base64Key, 'base64'),
      Buffer.from(iv, 'base64url'),
    );
    decipher.setAuthTag(Buffer.from(tag, 'base64url'));
    decipher.update(Buffer.from(data, 'base64url'));
    decipher.final();
    return true;
  } catch {
    return false;
  }
}

/** One value the app already locked on this database, to try the key on. */
const ONE_LOCKED = `
  select locked from (
    select aadhaar_enc as locked from customers where aadhaar_enc is not null
    union all select aadhaar_enc from person_identity where aadhaar_enc is not null
    union all select pan_enc from person_identity where pan_enc is not null
    union all select bank_account_enc from person_identity where bank_account_enc is not null
  ) any_locked limit 1`;

/**
 * The key for this target. Numbers locked with the wrong key could never be read again in the
 * app, so it stops when the key cannot open a value the database already holds, or, when it
 * holds none yet, when the key does not have the server key's fingerprint (README).
 */
export async function peopleKey(
  target: pg.Client,
  envKey: string | undefined,
  fingerprint?: string | undefined,
): Promise<string> {
  const practice = await isPractice(target);
  const key = chooseKey({ practice, envKey });
  if (fingerprint && fingerprint.trim().toLowerCase() !== keyFingerprint(key)) {
    throw new Error('This key does not have the fingerprint of the server key.');
  }
  const { rows } = await target.query<{ locked: string }>(ONE_LOCKED);
  const locked = rows[0]?.locked;
  if (locked && !keyOpens(locked, key)) {
    throw new Error(
      'This key does not open the Aadhaar, PAN or bank numbers this database already holds. Use the key of the app on this database.',
    );
  }
  if (!locked && !practice && !fingerprint) {
    throw new Error(
      'Nothing is locked on this database yet, so the key cannot be tried. Set PEOPLE_KEY_FINGERPRINT to the server key fingerprint (README).',
    );
  }
  return key;
}
