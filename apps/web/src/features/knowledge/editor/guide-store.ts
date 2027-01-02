import type { GuideDetail, GuideInput, GuideStatus, GuideUpdate } from '@oneohm/api-contracts';
import { ApiError, describeError } from '@/lib/api/api-error';
import { worthRetrying } from '@/lib/api/worth-retrying';
import { bodyOf, draftOf, type GuideDraft } from './guide-draft';

/** A draft saves itself this long after the last change. */
const AUTOSAVE_MS = 3000;
/** And tries again after this long when the connection was lost. */
const RETRY_MS = 15_000;

export interface GuideSender {
  create(body: GuideInput): Promise<GuideDetail>;
  update(id: string, body: GuideUpdate): Promise<GuideDetail>;
  setStatus(
    id: string,
    change: { readonly status: GuideStatus; readonly version: number },
  ): Promise<GuideDetail>;
  read(id: string): Promise<GuideDetail>;
}

export interface EditorState {
  readonly draft: GuideDraft;
  /** Null until the first save. */
  readonly id: string | null;
  readonly version: number;
  readonly status: GuideStatus;
  readonly dirty: boolean;
  readonly busy: boolean;
  readonly savedAt: Date | null;
  /** Someone else saved this guide in between: nothing saves until the writer decides. */
  readonly stale: boolean;
  readonly error: string | null;
  readonly fieldErrors: Readonly<Record<string, string>>;
}

interface StoreOptions {
  readonly start: GuideDraft;
  readonly guide: GuideDetail | null;
  readonly sender: GuideSender;
  readonly onSaved?: (guide: GuideDetail) => void;
}

const sameAs = (draft: GuideDraft) => JSON.stringify(bodyOf(draft));

/**
 * The guide being written, and its saves. Saves go out one after the other, so two never
 * race and a new guide is made once; a failed save leaves the typing as it is.
 */
export function createGuideStore({ start, guide, sender, onSaved }: StoreOptions) {
  let state: EditorState = {
    draft: start,
    id: guide?.id ?? null,
    version: guide?.version ?? 0,
    status: guide?.status ?? 'draft',
    dirty: false,
    busy: false,
    savedAt: null,
    stale: false,
    error: null,
    fieldErrors: {},
  };
  let savedBody = sameAs(start);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  let line: Promise<unknown> = Promise.resolve();
  const listeners = new Set<() => void>();

  const set = (patch: Partial<EditorState>) => {
    state = { ...state, ...patch };
    for (const listener of listeners) listener();
  };

  const plan = (wait: number) => {
    clearTimeout(timer);
    if (stopped || !state.dirty || state.stale || state.status !== 'draft') return;
    timer = setTimeout(() => void save(), wait);
  };

  /** Runs after everything before it, and keeps what went wrong on the screen. */
  const inLine = <T>(work: () => Promise<T>): Promise<T | undefined> => {
    const next = line.then(async () => {
      set({ busy: true });
      try {
        return await work();
      } catch (caught) {
        const error = caught instanceof ApiError ? caught : null;
        set({
          error: describeError(caught),
          fieldErrors: error?.fieldErrors ?? {},
          stale: state.stale || error?.code === 'stale',
        });
        if (worthRetrying(caught)) plan(RETRY_MS);
        return undefined;
      } finally {
        set({ busy: false });
      }
    });
    line = next;
    return next;
  };

  const took = (saved: GuideDetail) => {
    set({
      id: saved.id,
      version: saved.version,
      status: saved.status,
      error: null,
      fieldErrors: {},
      stale: false,
    });
    onSaved?.(saved);
  };

  /** Sends the draft when it has changes, or was never saved. */
  const send = async () => {
    if (state.id && !state.dirty) return;
    const { draft, id, version } = state;
    const body = bodyOf(draft);
    const saved = id ? await sender.update(id, { ...body, version }) : await sender.create(body);
    savedBody = JSON.stringify(body);
    set({ dirty: sameAs(state.draft) !== savedBody, savedAt: new Date() });
    took(saved);
    plan(AUTOSAVE_MS);
  };

  const save = (): Promise<boolean> => {
    clearTimeout(timer);
    return inLine(async () => {
      await send();
      return true;
    }).then((done) => done === true);
  };

  const readCurrent = () => {
    if (!state.id) throw new Error('There is no saved guide yet.');
    return sender.read(state.id);
  };

  return {
    get: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    edit(change: (draft: GuideDraft) => GuideDraft) {
      const draft = change(state.draft);
      if (draft === state.draft) return;
      set({ draft, dirty: sameAs(draft) !== savedBody });
      plan(AUTOSAVE_MS);
    },
    save,
    /** Saves the last words first; the status changes only when that worked. */
    setStatus(status: GuideStatus): Promise<GuideDetail | undefined> {
      clearTimeout(timer);
      return inLine(async () => {
        await send();
        if (!state.id) return undefined;
        const saved = await sender.setStatus(state.id, { status, version: state.version });
        took(saved);
        return saved;
      });
    },
    /** After `stale`: my words replace what the other person saved. */
    keepMine: () =>
      inLine(async () => {
        const theirs = await readCurrent();
        set({ version: theirs.version, status: theirs.status, dirty: true });
        await send();
      }),
    /** After `stale`: their words replace mine. */
    takeTheirs: () =>
      inLine(async () => {
        const theirs = await readCurrent();
        const draft = draftOf(theirs);
        savedBody = sameAs(draft);
        set({ draft, dirty: false });
        took(theirs);
      }),
    /** The page is open (again). */
    begin() {
      stopped = false;
      plan(AUTOSAVE_MS);
    },
    stop() {
      stopped = true;
      clearTimeout(timer);
    },
  };
}

export type GuideStore = ReturnType<typeof createGuideStore>;
