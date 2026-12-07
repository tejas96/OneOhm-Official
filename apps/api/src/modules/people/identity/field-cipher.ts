import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { Logger } from '@nestjs/common';
import type { Environment } from '../../../config/environment';

const VERSION = 'v1';

/** Outside production only: a fixed key so local data stays readable between restarts. */
const DEVELOPMENT_KEY = Buffer.alloc(32, 'oneohm-local-people-key').toString('base64');

/**
 * AES-256-GCM for single text values (Aadhaar, PAN, account number), the same
 * `v1.<iv>.<tag>.<data>` (base64url) format as the marketing secrets. The key is
 * PEOPLE_ENCRYPTION_KEY, 32 bytes in base64.
 */
export class FieldCipher {
  private readonly key: Buffer;

  constructor(base64Key: string) {
    this.key = Buffer.from(base64Key, 'base64');
    if (this.key.length !== 32) throw new Error('The people encryption key must be 32 bytes.');
  }

  seal(plain: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
    return [VERSION, iv, cipher.getAuthTag(), data]
      .map((part) => (typeof part === 'string' ? part : part.toString('base64url')))
      .join('.');
  }

  /** Throws when the key is wrong or the stored text was changed. */
  open(sealed: string): string {
    const [version, iv, tag, data] = sealed.split('.');
    if (version !== VERSION || !iv || !tag || !data) throw new Error('Unknown sealed format.');
    const decipher = createDecipheriv('aes-256-gcm', this.key, Buffer.from(iv, 'base64url'));
    decipher.setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([
      decipher.update(Buffer.from(data, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
  }
}

/** The cipher for this environment; production cannot start without the key (environment.ts). */
export function peopleCipher(
  env: Pick<Environment, 'NODE_ENV' | 'PEOPLE_ENCRYPTION_KEY'>,
): FieldCipher {
  if (env.PEOPLE_ENCRYPTION_KEY) return new FieldCipher(env.PEOPLE_ENCRYPTION_KEY);
  if (env.NODE_ENV === 'production') throw new Error('PEOPLE_ENCRYPTION_KEY is not set.');
  new Logger('FieldCipher').warn(
    'PEOPLE_ENCRYPTION_KEY is not set: using the development key. Never use it with real data.',
  );
  return new FieldCipher(DEVELOPMENT_KEY);
}
