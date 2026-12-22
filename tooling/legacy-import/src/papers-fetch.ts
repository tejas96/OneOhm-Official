// Brings the old files to a private folder on this computer, once each. The old storage is
// only read. A run that stops half way goes on where it stopped.
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  ACCEPTED_FILE_TYPES,
  type AcceptedFileType,
  detectFileType,
  uploadLimitOf,
} from '@oneohm/domain';

export interface OldFile {
  readonly id: string;
  readonly url: string;
  /** The size the old app wrote down; null when it did not. */
  readonly size: number | null;
}

export type Fetched =
  | {
      readonly ok: true;
      readonly contentType: AcceptedFileType;
      readonly size: number;
      readonly sha256: string;
      readonly md5: string;
    }
  /** `broken`: the old file itself is bad, so asking again cannot help. */
  | { readonly ok: false; readonly broken: boolean; readonly reason: string };

export interface FetchOptions {
  readonly dir: string;
  /** The old storage, `https://<bucket>.fly.storage.tigris.dev`. */
  readonly base: string;
  readonly get?: typeof fetch;
  readonly wait?: (ms: number) => Promise<unknown>;
}

const TRIES = 4;
const digest = (kind: 'sha256' | 'md5', bytes: Buffer) =>
  createHash(kind).update(bytes).digest('hex');

/** The file's address with safe letters. Only the old storage itself is ever asked. */
export function fileUrl(url: string, base: string): string {
  const full = /^[a-z]+:\/\//i.test(url) ? url : `${base}/${url.replace(/^\/+/, '')}`;
  if (!full.startsWith(`${base}/`)) throw new Error('This address is not the old file storage.');
  const key = full.slice(base.length + 1);
  const letters = key
    .split('/')
    .map((part) => encodeURIComponent(part).replace(/%25([0-9A-Fa-f]{2})/g, '%$1'));
  return `${base}/${letters.join('/')}`;
}

/** What the bytes are, or why the new app would refuse them. */
export function inspect(bytes: Buffer): Fetched {
  if (bytes.length === 0) return { ok: false, broken: true, reason: 'empty file' };
  const type = detectFileType(bytes);
  if (!type || !(ACCEPTED_FILE_TYPES as readonly string[]).includes(type))
    return { ok: false, broken: true, reason: 'not a photo or a PDF' };
  if (bytes.length > uploadLimitOf(type))
    return { ok: false, broken: true, reason: 'larger than the new app takes' };
  return {
    ok: true,
    contentType: type as AcceptedFileType,
    size: bytes.length,
    sha256: digest('sha256', bytes),
    md5: digest('md5', bytes),
  };
}

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
const failed = (reason: string): Fetched => ({ ok: false, broken: false, reason });

async function download(file: OldFile, options: FetchOptions): Promise<Buffer | Fetched> {
  const url = fileUrl(file.url, options.base);
  let reason = '';
  for (let turn = 1; turn <= TRIES; turn += 1) {
    try {
      const answer = await (options.get ?? fetch)(url, { signal: AbortSignal.timeout(60_000) });
      if (answer.ok) return Buffer.from(await answer.arrayBuffer());
      // Not waited for: the answer is not needed any more.
      answer.body?.cancel().catch(() => undefined);
      if (answer.status === 404)
        return { ok: false, broken: true, reason: 'gone from the old storage' };
      reason = `the old storage answered ${answer.status}`;
    } catch (error) {
      reason = `no answer (${error instanceof Error ? error.name : 'error'})`;
    }
    if (turn < TRIES) await (options.wait ?? pause)(500 * 2 ** turn);
  }
  return failed(reason);
}

/**
 * The file in the private folder, fetched when it is not there yet. The fingerprint is kept
 * beside it, so a damaged copy is noticed and fetched again.
 */
export async function fetchPaper(file: OldFile, options: FetchOptions): Promise<Fetched> {
  mkdirSync(options.dir, { recursive: true, mode: 0o700 });
  const path = join(options.dir, file.id);
  const note = `${path}.sha256`;
  if (existsSync(path) && existsSync(note)) {
    const saved = inspect(readFileSync(path));
    if (saved.ok && saved.sha256 === readFileSync(note, 'utf8')) return saved;
  }
  const bytes = await download(file, options);
  if (!Buffer.isBuffer(bytes)) return bytes;
  // Before anything else: a wrong answer says nothing about the old file itself.
  if (file.size !== null && file.size !== bytes.length)
    return failed(`${bytes.length} bytes came, the old app says ${file.size}`);
  const found = inspect(bytes);
  if (!found.ok) return found;
  writeFileSync(`${path}.part`, bytes, { mode: 0o600 });
  renameSync(`${path}.part`, path);
  writeFileSync(note, found.sha256, { mode: 0o600 });
  chmodSync(options.dir, 0o700);
  return found;
}

/**
 * Runs `work` for every item, `width` at a time, and keeps the order of the answers. After a
 * failure nothing new starts, and it throws only when all running work has ended, so a caller
 * may clean up right after.
 */
export async function inParallel<T, R>(
  items: readonly T[],
  width: number,
  work: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  let failure: { readonly error: unknown } | null = null;
  const lane = async () => {
    while (next < items.length && !failure) {
      const index = next++;
      try {
        results[index] = await work(items[index] as T, index);
      } catch (error) {
        failure ??= { error };
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(width, items.length) }, lane));
  if (failure) throw (failure as { readonly error: unknown }).error;
  return results;
}
