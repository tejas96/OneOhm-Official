import type { KnowledgeFile } from '@oneohm/api-contracts';
import { isVideoType, KNOWLEDGE_PICTURE_TYPES, MAX_KNOWLEDGE_BYTES } from '@oneohm/domain';
import { describeError } from '@/lib/api/api-error';
import { worthRetrying } from '@/lib/api/worth-retrying';

/** Where a file goes in the guide when it is up. */
export type UploadTarget =
  | { readonly kind: 'file' }
  | { readonly kind: 'video' }
  | { readonly kind: 'picture'; readonly stepId: string };

export type SendFile = (
  file: File,
  options: { readonly signal: AbortSignal; readonly onProgress: (fraction: number) => void },
) => Promise<KnowledgeFile>;

export interface Upload {
  readonly key: string;
  readonly file: File;
  readonly target: UploadTarget;
  /** 0 to 1. */
  readonly progress: number;
  /** Refused here, before it was sent. */
  readonly problem: 'tooBig' | 'empty' | 'notPicture' | 'notVideo' | null;
  /** The server's words. */
  readonly error: string | null;
  readonly retryable: boolean;
}

/** A 100 MB video must not hold up a small picture, and ten files must not go at once. */
const AT_ONCE = 2;

/** A step takes a picture, and the top of the guide a video; the list of files takes all. */
function wrongSort(target: UploadTarget, type: string): Upload['problem'] {
  if (target.kind === 'picture' && !(KNOWLEDGE_PICTURE_TYPES as readonly string[]).includes(type))
    return 'notPicture';
  return target.kind === 'video' && !isVideoType(type) ? 'notVideo' : null;
}

function problemOf(file: File, target: UploadTarget): Upload['problem'] {
  if (file.size === 0) return 'empty';
  if (file.size > MAX_KNOWLEDGE_BYTES) return 'tooBig';
  // Windows does not know every type by name; the server looks inside the file.
  return file.type === '' ? null : wrongSort(target, file.type);
}

const samePlace = (a: UploadTarget, b: UploadTarget) =>
  a.kind === b.kind &&
  (a.kind === 'picture' && b.kind === 'picture' ? a.stepId === b.stepId : a.kind === 'video');

export const hasFailed = (upload: Upload) => upload.problem !== null || upload.error !== null;

/**
 * The files on their way to the server. A failed one stays on the list with its words and a
 * retry; only a finished one reaches the guide. The video and a step's picture have one
 * place, so a new pick takes over from the one still uploading.
 */
export function createUploads({
  send,
  onDone,
}: {
  readonly send: SendFile;
  readonly onDone: (target: UploadTarget, file: KnowledgeFile) => void;
}) {
  let uploads: readonly Upload[] = [];
  let count = 0;
  const running = new Map<string, AbortController>();
  const listeners = new Set<() => void>();

  const set = (next: readonly Upload[]) => {
    uploads = next;
    for (const listener of listeners) listener();
  };
  const change = (key: string, patch: Partial<Upload>) =>
    set(uploads.map((upload) => (upload.key === key ? { ...upload, ...patch } : upload)));
  const drop = (key: string) => set(uploads.filter((upload) => upload.key !== key));

  const run = (upload: Upload) => {
    const controller = new AbortController();
    running.set(upload.key, controller);
    const mine = () => running.get(upload.key) === controller;
    send(upload.file, {
      signal: controller.signal,
      onProgress: (progress) => mine() && change(upload.key, { progress }),
    })
      .then((file) => {
        if (!mine()) return;
        running.delete(upload.key);
        // The server looks inside the file; a renamed one shows its real sort here.
        const problem = wrongSort(upload.target, file.contentType);
        if (problem) return change(upload.key, { problem });
        drop(upload.key);
        onDone(upload.target, file);
      })
      .catch((error: unknown) => {
        if (!mine()) return;
        running.delete(upload.key);
        change(upload.key, { error: describeError(error), retryable: worthRetrying(error) });
      })
      .finally(next);
  };

  const next = () => {
    for (const upload of uploads) {
      if (running.size >= AT_ONCE) return;
      if (!hasFailed(upload) && !running.has(upload.key)) run(upload);
    }
  };

  const cancel = (key: string) => {
    const controller = running.get(key);
    running.delete(key);
    drop(key);
    controller?.abort();
    next();
  };

  const stop = () => {
    const stopped = [...running.values()];
    running.clear();
    // The waiting ones go first, or a free place would start them.
    set([]);
    for (const controller of stopped) controller.abort();
  };

  const add = (files: Iterable<File>, target: UploadTarget) => {
    for (const upload of uploads) if (samePlace(upload.target, target)) cancel(upload.key);
    const added = Array.from(files).map((file): Upload => {
      count += 1;
      const problem = problemOf(file, target);
      return {
        key: `upload-${count}`,
        file,
        target,
        progress: 0,
        problem,
        error: null,
        retryable: false,
      };
    });
    set([...uploads, ...added]);
    next();
  };

  return {
    get: () => uploads,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    add,
    /** This file and no other: a second press starts it again, and never sends it twice. */
    only(file: File, target: UploadTarget) {
      stop();
      add([file], target);
    },
    retry(key: string) {
      change(key, { error: null, progress: 0 });
      next();
    },
    cancel,
    /** The step is gone: so is the picture on its way to it. */
    cancelStep(stepId: string) {
      for (const upload of uploads)
        if (samePlace(upload.target, { kind: 'picture', stepId })) cancel(upload.key);
    },
    stop,
  };
}

export type UploadsStore = ReturnType<typeof createUploads>;
