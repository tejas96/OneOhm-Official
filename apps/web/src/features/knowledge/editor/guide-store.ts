import type { GuideDetail, GuideInput, GuideStatus, GuideUpdate } from '@oneohm/api-contracts';
import { hashKey } from '@tanstack/react-query';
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
  /** My words are kept but not sent: the guide went live, or to the archive, meanwhile. */
  readonly held: Exclude<GuideStatus, 'draft'> | null;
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
const isStale = (error: unknown) => error instanceof ApiError && error.code === 'stale';
/** The server gives the keys back in its own order, so the order must not count. */
const sameWords = (one: GuideInput, other: GuideInput) => hashKey([one]) === hashKey([other]);

/** Their limit on who can see the guide, unless I changed it too: it must not get lost. */
function withTheirRoles(mine: GuideDraft, base: GuideInput, theirs: GuideDetail): GuideDraft {
  const changed = bodyOf(mine).roleKeys.join() !== base.roleKeys.join();
  if (changed || theirs.roleKeys.join() === base.roleKeys.join()) return mine;
  const { audience, roleKeys } = draftOf(theirs);
  return { ...mine, audience, roleKeys };
}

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
    held: null,
    error: null,
    fieldErrors: {},
  };
  /** Sent, but the answer never came: the server may have them or not. */
  let unanswered: GuideInput[] = [];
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
          // The card about the other person says it already.
          error: isStale(caught) ? null : describeError(caught),
          fieldErrors: error?.fieldErrors ?? {},
          stale: state.stale || isStale(caught),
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
      held: null,
    });
    onSaved?.(saved);
  };

  /** Saves over `version`. My own save whose answer was lost is not another person's. */
  const update = async (id: string, body: GuideInput, version: number): Promise<GuideDetail> => {
    try {
      return await sender.update(id, { ...body, version });
    } catch (caught) {
      if (worthRetrying(caught)) unanswered.push(body);
      if (!isStale(caught) || unanswered.length === 0) throw caught;
      const now = await sender.read(id);
      const words = bodyOf(draftOf(now));
      const mine = now.version === version + 1 && unanswered.some((one) => sameWords(one, words));
      if (!mine) throw caught;
      return sender.update(id, { ...body, version: now.version });
    }
  };

  /** Sends the draft when it has changes, or was never saved. */
  const send = async () => {
    if (state.id && !state.dirty) return;
    const { draft, id, version } = state;
    const body = bodyOf(draft);
    const saved = id ? await update(id, body, version) : await sender.create(body);
    unanswered = [];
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
    /**
     * Saves the last words first; the status changes only when that worked. Into the archive
     * it is the other way round: readers must not see unfinished words on the way out.
     */
    setStatus(status: GuideStatus): Promise<GuideDetail | undefined> {
      clearTimeout(timer);
      return inLine(async () => {
        const first = status !== 'archived' || !state.id;
        if (first) await send();
        if (!state.id) return undefined;
        const saved = await sender.setStatus(state.id, { status, version: state.version });
        took(saved);
        if (!first) await send();
        return saved;
      });
    },
    /**
     * After `stale`: my words replace what the other person saved. A guide that is no draft
     * any more waits for the writer's own press on Save, which checks it first.
     */
    keepMine: () =>
      inLine(async () => {
        const theirs = await readCurrent();
        const base = JSON.parse(savedBody) as GuideInput;
        const { version, status } = theirs;
        set({ version, status, draft: withTheirRoles(state.draft, base, theirs), dirty: true });
        if (status === 'draft') return send();
        set({ stale: false, held: status, error: null, fieldErrors: {} });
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
