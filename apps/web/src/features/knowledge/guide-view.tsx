'use client';

import type { GuideDetail } from '@oneohm/api-contracts';
import {
  Badge,
  Button,
  EmptyState,
  PageHeader,
  pageEnter,
  StatusPill,
  useToast,
} from '@oneohm/design-system/web';
import { ArchiveRestore, FileQuestion, Link2, PencilLine } from 'lucide-react';
import { motion } from 'motion/react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { BlockedPage, ListSkeleton, LoadError } from '@/components/query-state';
import { ApiError } from '@/lib/api/api-error';
import { useFormatter } from '@/lib/format/use-formatter';
import { useApiForm } from '@/lib/forms/use-api-form';
import { Crumbs } from './crumbs';
import { FilePreview } from './file-preview';
import { GuideBody } from './guide-body';
import { GuideFeedback } from './guide-feedback';
import { GuideSide } from './guide-side';
import { RequestGuide } from './request-guide';
import { useGuideMeta } from './rows';
import { useFileParam } from './use-file-param';
import { useGuideProgress } from './use-guide-progress';
import { useCanReadGuides, useCanWriteGuides, useGuide, useSetGuideStatus } from './use-knowledge';

export const isGone = (error: unknown) => error instanceof ApiError && error.status === 404;

/** One guide to read: what to keep ready, the video, the steps and the files. */
export function GuideView({ id }: { readonly id: string }) {
  const t = useTranslations('knowledge');
  return useCanReadGuides() ? <GuideContent id={id} /> : <BlockedPage title={t('title')} />;
}

function GuideContent({ id }: { readonly id: string }) {
  const t = useTranslations('knowledge');
  const query = useGuide(id);
  const [openId, openFile] = useFileParam();
  const progress = useGuideProgress(id);
  if (query.isPending) return <ListSkeleton label={t('loading')} />;
  if (query.isError)
    return isGone(query.error) ? (
      <GuideGone />
    ) : (
      <LoadError error={query.error} onRetry={() => query.refetch()} />
    );
  const guide = query.data;
  const live = guide.status === 'published';
  return (
    <motion.div {...pageEnter} className="mx-auto flex w-full max-w-[72rem] flex-col gap-6 py-2">
      <Crumbs department={guide.department} />
      <PageHeader
        title={guide.title || t('drafts.untitled')}
        description={<GuideFacts guide={guide} />}
        actions={<GuideActions guide={guide} />}
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <GuideBody
            guide={guide}
            done={guide.doneStepIds}
            onFile={openFile}
            {...(live ? { onToggle: progress.toggle } : {})}
          />
          {live && <GuideFeedback helpful={guide.helpful} onAnswer={progress.answer} />}
        </div>
        <GuideSide guide={guide} />
      </div>
      <FilePreview id={openId} removable={false} onClose={() => openFile(null)} />
    </motion.div>
  );
}

/** An old link, or a guide that is not for this person: say so, and offer a way on. */
export function GuideGone() {
  const t = useTranslations('knowledge');
  return (
    <div className="mx-auto flex w-full max-w-[72rem] flex-col gap-6 py-2">
      <Crumbs />
      <EmptyState
        icon={<FileQuestion />}
        title={t('guide.gone')}
        description={t('guide.goneBody')}
        action={<RequestGuide />}
      />
    </div>
  );
}

function GuideFacts({ guide }: { readonly guide: GuideDetail }) {
  const t = useTranslations('knowledge');
  const meta = useGuideMeta();
  const format = useFormatter();
  const date = format.dateTime(new Date(guide.updatedAt), { day: 'numeric', month: 'short' });
  const facts = [
    meta(guide),
    guide.updatedByName
      ? t('guide.updatedBy', { date, name: guide.updatedByName })
      : t('guide.updated', { date }),
    guide.reads > 0 && t('counts.reads', { count: guide.reads }),
  ];
  return (
    <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 type-body-sm">
      {guide.status !== 'published' && (
        <StatusPill
          size="sm"
          tone={guide.status === 'draft' ? 'atRisk' : 'done'}
          glyph="waiting"
          label={t(`guide.status.${guide.status}`)}
        />
      )}
      {guide.department && (
        <Badge variant="accent">{t(`departments.${guide.department}.name`)}</Badge>
      )}
      {facts.filter(Boolean).join(' · ')}
    </span>
  );
}

function GuideActions({ guide }: { readonly guide: GuideDetail }) {
  const t = useTranslations('knowledge.guide');
  const toast = useToast();
  const canWrite = useCanWriteGuides();
  const setStatus = useSetGuideStatus();
  const form = useApiForm();
  const copy = () => {
    const address = `${window.location.origin}/knowledge/guides/${guide.id}`;
    // Without HTTPS there is no clipboard at all, so the call itself can fail too.
    Promise.resolve()
      .then(() => navigator.clipboard.writeText(address))
      .then(() => toast({ title: t('copied'), tone: 'success' }))
      .catch(() => toast({ title: t('copyFailed'), description: address, tone: 'error' }));
  };
  const restore = () =>
    form.run(
      () => setStatus(guide, 'draft'),
      () => toast({ title: t('restored'), tone: 'success' }),
    );
  return (
    <>
      {form.error && (
        <p role="alert" className="type-body-sm text-overdue">
          {form.error}
        </p>
      )}
      {guide.status === 'published' && (
        <Button leadingIcon={<Link2 aria-hidden />} onClick={copy}>
          {t('copyLink')}
        </Button>
      )}
      {canWrite && guide.status === 'archived' && (
        <Button
          leadingIcon={<ArchiveRestore aria-hidden />}
          pending={form.pending}
          onClick={() => void restore()}
        >
          {t('restore')}
        </Button>
      )}
      {canWrite && guide.status !== 'archived' && (
        <Button asChild>
          <Link href={`/knowledge/guides/${guide.id}/edit`}>
            <PencilLine aria-hidden className="size-4" />
            {t('edit')}
          </Link>
        </Button>
      )}
    </>
  );
}
