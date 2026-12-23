import { describe, expect, it } from 'vitest';
import { FieldCipher, peopleCipher } from './field-cipher';

const key = Buffer.alloc(32, 3).toString('base64');

describe('FieldCipher', () => {
  it('seals and opens a value, differently each time', () => {
    const cipher = new FieldCipher(key);
    const first = cipher.seal('234123412346');
    expect(first).not.toContain('234123412346');
    expect(first).not.toBe(cipher.seal('234123412346'));
    expect(cipher.open(first)).toBe('234123412346');
  });

  it('refuses a wrong key and a changed text', () => {
    const sealed = new FieldCipher(key).seal('ABCDE1234F');
    expect(() => new FieldCipher(Buffer.alloc(32, 4).toString('base64')).open(sealed)).toThrow();
    const [v, iv, tag, data = ''] = sealed.split('.');
    // Always another first letter: a fixed ending was, 1 time in 256, the text itself.
    const changed = [v, iv, tag, `${data.startsWith('A') ? 'B' : 'A'}${data.slice(1)}`].join('.');
    expect(() => new FieldCipher(key).open(changed)).toThrow();
  });

  it('falls back to the development key only outside production', () => {
    expect(peopleCipher({ NODE_ENV: 'test', PEOPLE_ENCRYPTION_KEY: undefined })).toBeInstanceOf(
      FieldCipher,
    );
    expect(() =>
      peopleCipher({ NODE_ENV: 'production', PEOPLE_ENCRYPTION_KEY: undefined }),
    ).toThrow(/PEOPLE_ENCRYPTION_KEY/);
  });
});
