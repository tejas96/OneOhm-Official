import type { PersonBase } from '@oneohm/api-contracts';

export type TrackingChoice = 'follow' | 'on' | 'off';

export interface WorkDraft {
  /** Digits as typed; empty means the company default. */
  readonly limit: string;
  readonly tracking: TrackingChoice;
  /** The base place as typed: "lat, lng"; empty means none. */
  readonly base: string;
  readonly baseLabel: string;
}

/** "19.0760, 72.8777" to a point; null when empty, 'invalid' when it is not two coordinates. */
export function parseBase(
  text: string,
): { latitude: number; longitude: number } | null | 'invalid' {
  if (text.trim() === '') return null;
  const parts = text.split(/[,\s]+/).filter(Boolean);
  if (parts.length !== 2) return 'invalid';
  const [latitude, longitude] = parts.map(Number) as [number, number];
  const ok =
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180;
  return ok ? { latitude, longitude } : 'invalid';
}

export const workDraftFrom = (person: {
  readonly personalTaskLimit: number | null;
  readonly tracking: 'on' | 'off' | null;
  readonly base?: PersonBase | null | undefined;
}): WorkDraft => ({
  limit: person.personalTaskLimit === null ? '' : String(person.personalTaskLimit),
  tracking: person.tracking ?? 'follow',
  base: person.base ? `${person.base.latitude}, ${person.base.longitude}` : '',
  baseLabel: person.base?.label ?? '',
});

/** The update body: an own limit or back to the default, and the location override. */
export function workBodyFrom(draft: WorkDraft) {
  const limit = Number.parseInt(draft.limit, 10);
  return {
    openTaskLimit: draft.limit.trim() === '' || Number.isNaN(limit) ? null : limit,
    tracking: draft.tracking === 'follow' ? null : draft.tracking,
    base: (() => {
      const place = parseBase(draft.base);
      return place === null || place === 'invalid'
        ? null
        : { ...place, label: draft.baseLabel.trim() || null };
    })(),
  };
}
