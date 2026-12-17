import type pg from 'pg';
import { describe, expect, it } from 'vitest';
import { DEVELOPMENT_KEY, seal } from './customer-map.js';
import { chooseKey, keyFingerprint, keyOpens, peopleKey } from './target-key.js';

const LIVE_KEY = Buffer.alloc(32, 'live-key-for-tests').toString('base64');

describe('the key that locks Aadhaar numbers', () => {
  it('uses the development key only on a database with the practice mark', () => {
    expect(chooseKey({ practice: true, envKey: undefined })).toBe(DEVELOPMENT_KEY);
  });

  it('never guesses a key for a database without the mark, whatever its address', () => {
    expect(() => chooseKey({ practice: false, envKey: undefined })).toThrow(
      /PEOPLE_ENCRYPTION_KEY/,
    );
  });

  it('refuses the development key on a database without the mark', () => {
    expect(() => chooseKey({ practice: false, envKey: DEVELOPMENT_KEY })).toThrow(
      /development key/,
    );
  });

  it('refuses the development key written another way, such as with a line break', () => {
    expect(() => chooseKey({ practice: false, envKey: `${DEVELOPMENT_KEY}\n` })).toThrow(
      /development key/,
    );
  });

  it('refuses a key that is not 32 bytes', () => {
    const short = Buffer.alloc(16, 'x').toString('base64');
    expect(() => chooseKey({ practice: false, envKey: short })).toThrow(/32 bytes/);
  });

  it('uses the key that is set', () => {
    expect(chooseKey({ practice: false, envKey: LIVE_KEY })).toBe(LIVE_KEY);
    expect(chooseKey({ practice: true, envKey: LIVE_KEY })).toBe(LIVE_KEY);
  });

  it('tells whether a key opens a locked value', () => {
    const locked = seal('123412341234', LIVE_KEY);
    expect(keyOpens(locked, LIVE_KEY)).toBe(true);
    expect(keyOpens(locked, DEVELOPMENT_KEY)).toBe(false);
    expect(keyOpens('not a locked value', LIVE_KEY)).toBe(false);
  });
});

describe('the key for a target database', () => {
  const target = (practice: boolean, locked: string | null) =>
    ({
      query: async (sql: string) => {
        if (sql.includes('legacy_import.practice')) return { rows: [{ practice }] };
        if (sql.includes('aadhaar_enc')) return { rows: locked ? [{ locked }] : [] };
        throw new Error(`Unexpected query: ${sql}`);
      },
    }) as unknown as pg.Client;

  it('stops when the key does not open a value the database already holds', async () => {
    const other = seal('123412341234', DEVELOPMENT_KEY);
    await expect(peopleKey(target(false, other), LIVE_KEY)).rejects.toThrow(/does not open/);
  });

  it('takes the key that opens a value the database already holds', async () => {
    const own = seal('123412341234', LIVE_KEY);
    await expect(peopleKey(target(false, own), LIVE_KEY)).resolves.toBe(LIVE_KEY);
  });

  it('asks for the key fingerprint when nothing locked is there yet to try the key on', async () => {
    await expect(peopleKey(target(false, null), LIVE_KEY)).rejects.toThrow(
      /PEOPLE_KEY_FINGERPRINT/,
    );
  });

  it('stops when the key does not have the fingerprint of the server key', async () => {
    const other = keyFingerprint(DEVELOPMENT_KEY);
    await expect(peopleKey(target(false, null), LIVE_KEY, other)).rejects.toThrow(/fingerprint/);
  });

  it('takes the key with the fingerprint of the server key', async () => {
    const own = keyFingerprint(LIVE_KEY);
    expect(own).toMatch(/^[0-9a-f]{16}$/);
    await expect(peopleKey(target(false, null), LIVE_KEY, own)).resolves.toBe(LIVE_KEY);
  });

  it('uses the development key on a practice copy with no key set', async () => {
    await expect(peopleKey(target(true, null), undefined)).resolves.toBe(DEVELOPMENT_KEY);
  });
});
