import type { KnowledgeDepartment } from './departments';

/** A guide needs this many steps before people can read it. */
export const MIN_GUIDE_STEPS = 2;

/** The longest texts and lists a guide may hold. */
export const GUIDE_LIMITS = {
  title: 120,
  summary: 300,
  steps: 30,
  stepTitle: 120,
  stepBody: 2000,
  stepNote: 500,
  beforeStart: 10,
  beforeStartItem: 200,
  files: 20,
} as const;

export interface GuideDraft {
  readonly title: string;
  readonly department: KnowledgeDepartment | null;
  readonly summary: string;
  readonly steps: readonly { readonly title: string }[];
}

export type PublishProblem = 'title' | 'department' | 'summary' | 'steps' | 'step_title';

/** What a guide still needs before it can be published; empty when it is ready. */
export function publishProblems(draft: GuideDraft): PublishProblem[] {
  const problems: PublishProblem[] = [];
  if (!draft.title.trim()) problems.push('title');
  if (!draft.department) problems.push('department');
  if (!draft.summary.trim()) problems.push('summary');
  if (draft.steps.length < MIN_GUIDE_STEPS) problems.push('steps');
  else if (draft.steps.some((step) => !step.title.trim())) problems.push('step_title');
  return problems;
}

const WORDS_A_MINUTE = 200;

/** How long the texts take to read, in whole minutes, never less than one. */
export function readMinutes(texts: readonly string[]): number {
  const words = texts.reduce((total, text) => total + text.split(/\s+/).filter(Boolean).length, 0);
  return Math.max(1, Math.ceil(words / WORDS_A_MINUTE));
}
