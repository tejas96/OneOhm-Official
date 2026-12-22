// The new app's private file storage (RustFS, S3 API): put a paper and prove it arrived,
// and take papers out again on undo. Same folders and settings as apps/api object storage.
import { createHash } from 'node:crypto';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { safeFileName } from '@oneohm/domain';
import type pg from 'pg';
import { isPractice } from './guard.js';
import { inParallel } from './papers-fetch.js';

export interface FileStore {
  put(key: string, body: Buffer, type: string): Promise<void>;
  /** Null when nothing is stored under this key. */
  head(key: string): Promise<{ size: number; etag: string } | null>;
  read(key: string): Promise<Buffer>;
  remove(key: string): Promise<void>;
}

function setting(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Set ${name}: the file storage of the database being filled.`);
  return value;
}

/** The storage named by the app's own STORAGE_* settings. Nothing is guessed. */
export function openStore(): FileStore {
  const Bucket = setting('STORAGE_BUCKET');
  const client = new S3Client({
    endpoint: setting('STORAGE_ENDPOINT'),
    region: process.env.STORAGE_REGION ?? 'ap-south-1',
    forcePathStyle: true,
    credentials: {
      accessKeyId: setting('STORAGE_ACCESS_KEY'),
      secretAccessKey: setting('STORAGE_SECRET_KEY'),
    },
  });
  return {
    async put(Key, Body, ContentType) {
      await client.send(
        new PutObjectCommand({ Bucket, Key, Body, ContentType, ContentLength: Body.length }),
      );
    },
    async head(Key) {
      try {
        const found = await client.send(new HeadObjectCommand({ Bucket, Key }));
        return { size: found.ContentLength ?? -1, etag: (found.ETag ?? '').replaceAll('"', '') };
      } catch (error) {
        const { name, $metadata } = error as {
          name?: string;
          $metadata?: { httpStatusCode?: number };
        };
        if (name === 'NotFound' || $metadata?.httpStatusCode === 404) return null;
        throw error;
      }
    },
    async read(Key) {
      const found = await client.send(new GetObjectCommand({ Bucket, Key }));
      return Buffer.from((await found.Body?.transformToByteArray()) ?? []);
    },
    async remove(Key) {
      await client.send(new DeleteObjectCommand({ Bucket, Key }));
    },
  };
}

/** The same id for the same text, so a second try writes over the first and leaves no strays. */
function sameId(text: string): string {
  const hex = createHash('sha256').update(text).digest('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join('-');
}

/** `customers/<id>/<uuid>/<name>`, as the app stores a paper of a customer with no project. */
export function paperKey(customerId: string, oldId: string, name: string): string {
  const dot = name.lastIndexOf('.');
  const safe = `${safeFileName(name.slice(0, dot))}${name.slice(dot)}`;
  return `customers/${customerId}/${sameId(`${customerId}:${oldId}`)}/${safe}`;
}

/** Stores the paper and checks that the storage holds the same bytes; throws when not. */
export async function putChecked(
  store: FileStore,
  paper: { key: string; body: Buffer; type: string; md5: string },
): Promise<void> {
  await store.put(paper.key, paper.body, paper.type);
  const found = await store.head(paper.key);
  const whole =
    found?.size === paper.body.length &&
    (/^[0-9a-f]{32}$/.test(found.etag)
      ? found.etag === paper.md5
      : (await store.read(paper.key)).equals(paper.body));
  if (!whole) throw new Error('A paper is not stored whole in the new storage.');
}

/**
 * Live is reached through a tunnel, so an address says nothing. The files this database
 * already knows must be in this storage, else papers would land in another app's storage.
 */
export async function assertOwnStorage(target: pg.Client, store: FileStore): Promise<void> {
  const { rows } = await target.query<{ storage_key: string }>(
    'select storage_key from documents order by created_at desc limit 5',
  );
  if (rows.length === 0) {
    if (await isPractice(target)) return;
    throw new Error('This database has no file yet, so its storage cannot be checked.');
  }
  for (const row of rows) {
    if (!(await store.head(row.storage_key)))
      throw new Error('This is the other storage: it does not hold the files of this database.');
  }
}

/** Removes the files, then their small previews. */
export async function removeAll(
  store: FileStore,
  keys: readonly string[],
  previews: readonly string[] = [],
): Promise<void> {
  await inParallel([...keys, ...previews], 8, (key) => store.remove(key));
}
