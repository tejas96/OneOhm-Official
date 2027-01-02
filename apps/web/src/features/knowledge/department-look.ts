import type { KnowledgeDepartment } from '@oneohm/domain';
import {
  BookOpen,
  Boxes,
  IndianRupee,
  type LucideIcon,
  SolarPanel,
  Target,
  UserRound,
  UtilityPole,
  Wrench,
} from 'lucide-react';

/** The icon of a department and the soft colour behind it, in both themes. */
export const DEPARTMENT_LOOK: Readonly<
  Record<KnowledgeDepartment, { readonly icon: LucideIcon; readonly tint: string }>
> = {
  sales: { icon: Target, tint: 'bg-accent-soft text-on-accent-soft' },
  projects: { icon: SolarPanel, tint: 'bg-on-track-tint text-on-track' },
  discom: { icon: UtilityPole, tint: 'bg-done-tint text-done' },
  service: { icon: Wrench, tint: 'bg-at-risk-tint text-at-risk' },
  finance: { icon: IndianRupee, tint: 'bg-review-tint text-review' },
  inventory: { icon: Boxes, tint: 'bg-waiting-tint text-waiting' },
  team_hr: { icon: UserRound, tint: 'bg-on-track-tint text-on-track' },
  using_oneohm: { icon: BookOpen, tint: 'bg-accent text-on-accent' },
};

export interface FileBadge {
  readonly label: 'PDF' | 'DOC' | 'XLS' | 'PPT' | 'IMG' | 'VIDEO' | 'FILE';
  readonly tint: string;
}

/** The short word on a file's row, like the label on a paper folder. */
export function fileBadge(contentType: string): FileBadge {
  if (contentType === 'application/pdf')
    return { label: 'PDF', tint: 'bg-overdue-tint text-overdue' };
  if (contentType.startsWith('video/'))
    return { label: 'VIDEO', tint: 'bg-review-tint text-review' };
  if (contentType.startsWith('image/'))
    return { label: 'IMG', tint: 'bg-accent-soft text-on-accent-soft' };
  if (/word/.test(contentType)) return { label: 'DOC', tint: 'bg-done-tint text-done' };
  if (/sheet|excel/.test(contentType))
    return { label: 'XLS', tint: 'bg-on-track-tint text-on-track' };
  if (/presentation|powerpoint/.test(contentType))
    return { label: 'PPT', tint: 'bg-at-risk-tint text-at-risk' };
  return { label: 'FILE', tint: 'bg-sunken text-ink-muted' };
}
