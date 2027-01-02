'use client';

import type { GuideCard, KnowledgeFile, ListedFile } from '@oneohm/api-contracts';
import { cn } from '@oneohm/design-system/web';
import { BookOpen, Video } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { fileSize } from '@/features/documents/document-row';
import { useFormatter } from '@/lib/format/use-formatter';
import { fileBadge } from './department-look';

const ROW =
  'flex w-full min-w-0 items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-sunken/70';

/** The short word in front of a file, set like a label. */
export function FileTag({ contentType }: { readonly contentType: string }) {
  const badge = fileBadge(contentType);
  return (
    <span
      className={cn(
        'inline-flex h-6 min-w-11 shrink-0 items-center justify-center rounded-sm px-1.5 font-mono text-[0.625rem] font-medium',
        badge.tint,
      )}
    >
      {badge.label}
    </span>
  );
}

/** "6 steps · 4 min read". */
export function useGuideMeta() {
  const t = useTranslations('knowledge.counts');
  return (guide: Pick<GuideCard, 'stepCount' | 'readMinutes'>) =>
    `${t('steps', { count: guide.stepCount })} · ${t('minRead', { count: guide.readMinutes })}`;
}

/** "PDF · 1.2 MB · used in 2 guides", or "Video · 5 min". */
export function useFileMeta() {
  const t = useTranslations('knowledge');
  return (file: KnowledgeFile & Partial<Pick<ListedFile, 'usedIn'>>) =>
    [
      file.durationSeconds
        ? t('counts.minVideo', { count: Math.max(1, Math.round(file.durationSeconds / 60)) })
        : null,
      fileSize(file.sizeBytes),
      file.usedIn?.length ? t('file.usedIn', { count: file.usedIn.length }) : null,
    ]
      .filter(Boolean)
      .join(' · ');
}

export function useShortDay() {
  const format = useFormatter();
  return (instant: string) =>
    format.dateTime(new Date(instant), { day: 'numeric', month: 'short' });
}

function RowText({ title, meta }: { readonly title: string; readonly meta?: ReactNode }) {
  return (
    <span className="flex min-w-0 flex-1 flex-col">
      <span className="type-body text-pretty break-words text-ink">{title}</span>
      {meta && <span className="type-body-sm text-ink-faint">{meta}</span>}
    </span>
  );
}

export function GuideRow({
  guide,
  href = `/knowledge/guides/${guide.id}`,
  onOpen,
}: {
  readonly guide: GuideCard;
  readonly href?: string;
  readonly onOpen?: (id: string) => void;
}) {
  const t = useTranslations('knowledge');
  const meta = useGuideMeta();
  const day = useShortDay();
  const Icon = guide.hasVideo ? Video : BookOpen;
  const inside = (
    <>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-on-accent-soft">
        <Icon aria-hidden className="size-4" />
      </span>
      <RowText
        title={guide.title || t('drafts.untitled')}
        meta={`${meta(guide)}${guide.reads > 0 ? ` · ${t('counts.reads', { count: guide.reads })}` : ''}`}
      />
      <time dateTime={guide.updatedAt} className="shrink-0 type-body-sm text-ink-faint">
        {day(guide.updatedAt)}
      </time>
    </>
  );
  return onOpen ? (
    <button type="button" onClick={() => onOpen(guide.id)} className={ROW}>
      {inside}
    </button>
  ) : (
    <Link href={href} className={ROW}>
      {inside}
    </Link>
  );
}

export function FileRow({
  file,
  onOpen,
  current = false,
}: {
  readonly file: KnowledgeFile & Partial<Pick<ListedFile, 'usedIn'>>;
  readonly onOpen: (id: string) => void;
  readonly current?: boolean;
}) {
  const meta = useFileMeta();
  const day = useShortDay();
  return (
    <button
      type="button"
      onClick={() => onOpen(file.id)}
      aria-haspopup="dialog"
      className={cn(ROW, current && 'bg-sunken/70')}
    >
      <FileTag contentType={file.contentType} />
      <RowText title={file.name} meta={meta(file)} />
      <time dateTime={file.createdAt} className="shrink-0 type-body-sm text-ink-faint">
        {day(file.createdAt)}
      </time>
    </button>
  );
}
