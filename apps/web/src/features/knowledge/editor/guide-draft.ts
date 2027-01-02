import type { GuideDetail, GuideInput, GuideStep, KnowledgeFile } from '@oneohm/api-contracts';
import { publishProblems } from '@oneohm/domain';

/** One thing to keep ready; the id keeps its box in place while lines come and go. */
export interface ReadyLine {
  readonly id: string;
  readonly text: string;
}

/** A guide as it is being written: whole files for the screen, and blank lines allowed. */
export interface GuideDraft
  extends Omit<GuideInput, 'steps' | 'beforeStart' | 'videoFileId' | 'fileIds' | 'roleKeys'> {
  readonly steps: readonly GuideStep[];
  readonly beforeStart: readonly ReadyLine[];
  readonly video: KnowledgeFile | null;
  readonly files: readonly KnowledgeFile[];
  readonly audience: 'everyone' | 'roles';
  /** Kept when the writer goes back to "everyone", so ticks are not lost by a wrong press. */
  readonly roleKeys: readonly string[];
}

/** An id the server takes. `crypto.randomUUID` is missing on a page without HTTPS. */
export function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const hex = [...bytes].map((byte, index) => {
    const value = index === 6 ? (byte & 0x0f) | 0x40 : index === 8 ? (byte & 0x3f) | 0x80 : byte;
    return value.toString(16).padStart(2, '0');
  });
  return [hex.slice(0, 4), hex.slice(4, 6), hex.slice(6, 8), hex.slice(8, 10), hex.slice(10)]
    .map((part) => part.join(''))
    .join('-');
}

export const blankStep = (title = ''): GuideStep => ({
  id: newId(),
  title,
  body: '',
  pictureFileId: null,
  tip: null,
  warning: null,
});

export const emptyDraft = (): GuideDraft => ({
  title: '',
  department: null,
  screen: null,
  summary: '',
  steps: [blankStep(), blankStep()],
  beforeStart: [],
  video: null,
  files: [],
  audience: 'everyone',
  roleKeys: [],
  pinned: false,
});

export const draftOf = (guide: GuideDetail): GuideDraft => ({
  title: guide.title,
  department: guide.department,
  screen: guide.screen,
  summary: guide.summary,
  steps: guide.steps,
  beforeStart: guide.beforeStart.map((text) => ({ id: newId(), text })),
  video: guide.video,
  files: guide.files,
  audience: guide.roleKeys.length > 0 ? 'roles' : 'everyone',
  roleKeys: guide.roleKeys,
  pinned: guide.pinned,
});

/** The step goes from one place to another; the others close up. */
export function moveStep(draft: GuideDraft, from: number, to: number): GuideDraft {
  const step = draft.steps[from];
  if (!step || from === to || to < 0 || to >= draft.steps.length) return draft;
  const rest = draft.steps.filter((_, index) => index !== from);
  return { ...draft, steps: [...rest.slice(0, to), step, ...rest.slice(to)] };
}

export const changeStep = (
  draft: GuideDraft,
  id: string,
  patch: Partial<Omit<GuideStep, 'id'>>,
): GuideDraft => ({
  ...draft,
  steps: draft.steps.map((step) => (step.id === id ? { ...step, ...patch } : step)),
});

const note = (text: string | null | undefined) => text?.trim() || null;

/** What the server gets: no blank lines, no empty notes. */
export const bodyOf = (draft: GuideDraft): GuideInput => ({
  title: draft.title,
  department: draft.department,
  screen: draft.screen,
  summary: draft.summary,
  steps: draft.steps.map((step) => ({
    ...step,
    tip: note(step.tip),
    warning: note(step.warning),
  })),
  beforeStart: draft.beforeStart.map((line) => line.text.trim()).filter(Boolean),
  videoFileId: draft.video?.id ?? null,
  fileIds: draft.files.map((file) => file.id),
  roleKeys: draft.audience === 'roles' ? [...draft.roleKeys] : [],
  pinned: draft.pinned,
});

export interface ReadyItem {
  readonly key: 'basics' | 'steps' | 'audience' | 'uploads';
  readonly ok: boolean;
}

/** The "Ready to publish?" list. Who can see it is on it only when roles must be picked. */
export function readyList(draft: GuideDraft, uploading: boolean): ReadyItem[] {
  const problems = publishProblems(draft);
  return [
    {
      key: 'basics',
      ok: !problems.some((problem) => ['title', 'department', 'summary'].includes(problem)),
    },
    { key: 'steps', ok: !problems.includes('steps') && !problems.includes('step_title') },
    ...(draft.audience === 'roles'
      ? [{ key: 'audience' as const, ok: draft.roleKeys.length > 0 }]
      : []),
    { key: 'uploads', ok: !uploading },
  ];
}
