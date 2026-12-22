import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type pg from 'pg';
import { describe, expect, it } from 'vitest';
import { assertOwnStorage, type FileStore, paperKey, putChecked } from './papers-store.js';
import { removeFiles } from './papers-write.js';

const BYTES = Buffer.from('the file');
const MD5 = '5e9a4cc3d7a4a2ed1a9d9b9d2f0e8c11';

function memory(change: Partial<FileStore> = {}) {
  const files = new Map<string, Buffer>();
  const store: FileStore = {
    put: async (key, body) => void files.set(key, body),
    head: async (key) => {
      const body = files.get(key);
      return body ? { size: body.length, etag: MD5 } : null;
    },
    read: async (key) => files.get(key) ?? Buffer.alloc(0),
    remove: async (key) => void files.delete(key),
    ...change,
  };
  return { store, files };
}
const database = (practice: boolean, keys: string[]) =>
  ({
    query: async (sql: string) =>
      sql.includes('legacy_import.practice')
        ? { rows: [{ practice }] }
        : { rows: keys.map((storage_key) => ({ storage_key })) },
  }) as unknown as pg.Client;

describe('the place of a paper in the new storage', () => {
  it('is the folder the app itself uses for a customer, and the same on every try', () => {
    const key = paperKey('customer-1', 'old-1', 'PAN card - IMG (loan).jpg');
    expect(key).toMatch(
      /^customers\/customer-1\/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\/PAN-card-IMG-loan\.jpg$/,
    );
    expect(paperKey('customer-1', 'old-1', 'PAN card - IMG (loan).jpg')).toBe(key);
    expect(paperKey('customer-1', 'old-2', 'PAN card - IMG (loan).jpg')).not.toBe(key);
    expect(paperKey('c', 'o', 'मृत्यू.jpg')).toMatch(/\/file\.jpg$/);
  });
});

describe('putting a paper in the new storage', () => {
  it('accepts it when the storage holds the same bytes', async () => {
    const { store, files } = memory();
    await putChecked(store, { key: 'k', body: BYTES, type: 'image/jpeg', md5: MD5 });
    expect(files.get('k')).toEqual(BYTES);
  });

  it('refuses a copy that is cut off, missing or different', async () => {
    const put = { key: 'k', body: BYTES, type: 'image/jpeg', md5: MD5 };
    const cut = memory({ head: async () => ({ size: 3, etag: MD5 }) });
    await expect(putChecked(cut.store, put)).rejects.toThrow(/not stored whole/);
    const missing = memory({ head: async () => null });
    await expect(putChecked(missing.store, put)).rejects.toThrow(/not stored whole/);
    const other = memory({ head: async () => ({ size: BYTES.length, etag: 'f'.repeat(32) }) });
    await expect(putChecked(other.store, put)).rejects.toThrow(/not stored whole/);
  });

  it('reads the file back when the storage gives no usable fingerprint', async () => {
    const head = async () => ({ size: BYTES.length, etag: 'abc-2' });
    const put = { key: 'k', body: BYTES, type: 'image/jpeg', md5: MD5 };
    await putChecked(memory({ head }).store, put);
    const wrong = memory({ head, read: async () => Buffer.from('THE FILE') });
    await expect(putChecked(wrong.store, put)).rejects.toThrow(/not stored whole/);
  });
});

describe('the storage belongs to the database', () => {
  it('stops when the files this database knows are not in this storage', async () => {
    const { store, files } = memory();
    await expect(assertOwnStorage(database(false, ['a']), store)).rejects.toThrow(/other storage/);
    files.set('a', BYTES);
    await expect(assertOwnStorage(database(false, ['a']), store)).resolves.toBeUndefined();
  });

  it('cannot tell on an empty database: only a practice copy may go on', async () => {
    const { store } = memory();
    await expect(assertOwnStorage(database(true, []), store)).resolves.toBeUndefined();
    await expect(assertOwnStorage(database(false, []), store)).rejects.toThrow(/cannot be checked/);
  });
});

describe('taking papers out again', () => {
  const start = () => {
    const box = memory();
    process.env.LEGACY_FILES_DIR = mkdtempSync(join(tmpdir(), 'legacy-remove-'));
    for (const key of ['a.jpg', 'a.jpg.thumb.webp', 'b.pdf', 'stays']) box.files.set(key, BYTES);
    return box;
  };

  it('removes each file and its small preview, and nothing else', async () => {
    const { store, files } = start();
    await removeFiles(store, ['a.jpg', 'a.jpg.thumb.webp', 'b.pdf', 'b.pdf.thumb.webp']);
    expect([...files.keys()]).toEqual(['stays']);
  });

  it('knows on the next try which files a failure left behind', async () => {
    const { store, files } = start();
    const broken = {
      ...store,
      remove: async () => {
        throw new Error('storage is away');
      },
    };
    await expect(removeFiles(broken, ['a.jpg', 'b.pdf'])).rejects.toThrow('storage is away');
    await removeFiles(store, []);
    expect([...files.keys()]).toEqual(['a.jpg.thumb.webp', 'stays']);
  });
});
