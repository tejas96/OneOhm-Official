import type { Person } from '@oneohm/api-contracts';
import { type WorkDraft, workBodyFrom, workDraftFrom } from './capacity/work-draft';
import { bodyFrom, draftFrom, type PersonDraft } from './person-draft';
import { type ProfileDraft, profileBodyFrom, profileDraftFrom } from './profile/profile-draft';

/** Only the keys that differ from what was loaded. */
export function changedOnly<T extends object>(body: T, loaded: T): Partial<T> {
  const keys = Object.keys(body) as (keyof T)[];
  return Object.fromEntries(
    keys
      .filter((key) => JSON.stringify(body[key]) !== JSON.stringify(loaded[key]))
      .map((key) => [key, body[key]]),
  ) as Partial<T>;
}

export interface PersonEdit {
  readonly draft: PersonDraft;
  readonly profile: ProfileDraft;
  readonly onLeave: boolean;
  readonly skills: string[];
  readonly work: WorkDraft;
  /** Undefined when the editor may not change pay. */
  readonly pay: number | null | undefined;
}

/**
 * The update for one person: only what was changed in this sheet since it opened, so a
 * sheet left open never puts back what someone else changed in the meantime.
 */
export function personChanges(edit: PersonEdit, loaded: Person, reseller: boolean) {
  const { draft, profile, onLeave, skills, work, pay } = edit;
  return {
    ...changedOnly(
      { ...bodyFrom(draft), onLeave, skills, ...workBodyFrom(work) },
      {
        ...bodyFrom(draftFrom(loaded)),
        onLeave: loaded.onLeave,
        skills: loaded.skills,
        ...workBodyFrom(workDraftFrom(loaded)),
      },
    ),
    profile: changedOnly(
      profileBodyFrom(profile, reseller),
      profileBodyFrom(profileDraftFrom(loaded), reseller),
    ),
    // Each change starts a new pay from today in the pay history.
    ...(pay !== undefined && pay !== (loaded.monthlyPayPaise ?? null)
      ? { monthlyPayPaise: pay }
      : {}),
  };
}
