'use client';

import type { KnowledgeHome } from '@oneohm/api-contracts';
import {
  Button,
  Card,
  EmptyState,
  PageHeader,
  pageEnter,
  SegmentedControl,
} from '@oneohm/design-system/web';
import { Archive, BookOpen, PencilLine, Plus, SearchX } from 'lucide-react';
import { motion } from 'motion/react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { BlockedPage, ListSkeleton, LoadError } from '@/components/query-state';
import { useChoiceParam } from '@/lib/use-choice-param';
import { useSearchParam } from '@/lib/use-search-param';
import { UploadFile } from './editor/upload-file-dialog';
import { FileList } from './file-list';
import { FilePreview } from './file-preview';
import { GuideList } from './guide-list';
import { Departments, MostRead, RecentlyAdded, Section, StartHere } from './home-sections';
import { RequestGuide } from './request-guide';
import { RequestsList } from './requests-list';
import { SearchBox } from './search-box';
import { useFileParam } from './use-file-param';
import { useCanReadGuides, useCanWriteGuides, useKnowledgeHome } from './use-knowledge';

const VIEWS = ['guides', 'drafts', 'archive', 'requests'] as const;

/** The Knowledge Centre's first page: search, what to read first, and the departments. */
export function KnowledgeHomeView() {
  const t = useTranslations('knowledge');
  return useCanReadGuides() ? <HomeContent /> : <BlockedPage title={t('title')} />;
}

function HomeContent() {
  const t = useTranslations('knowledge');
  const canWrite = useCanWriteGuides();
  const [asked, setView] = useChoiceParam('tab', VIEWS, 'guides');
  const view = canWrite ? asked : 'guides';
  const [openId, openFile] = useFileParam();
  return (
    <motion.div {...pageEnter} className="mx-auto flex w-full max-w-[72rem] flex-col gap-7 py-2">
      <PageHeader
        eyebrow={t('title')}
        title={t('home.title')}
        description={t('home.intro')}
        actions={
          canWrite && (
            <>
              <UploadFile />
              <Button asChild variant="primary">
                <Link href="/knowledge/guides/new">
                  <Plus aria-hidden className="size-4" />
                  {t('home.newGuide')}
                </Link>
              </Button>
            </>
          )
        }
      />
      {canWrite && (
        <SegmentedControl
          label={t('views.label')}
          value={view}
          onValueChange={setView}
          options={VIEWS.map((value) => ({ value, label: t(`views.${value}`) }))}
          className="self-start"
        />
      )}
      {view === 'guides' && <Reading onFile={openFile} openId={openId} />}
      {view === 'requests' && <RequestsList />}
      {view === 'drafts' && (
        <GuideList
          status="draft"
          empty={
            <EmptyState
              icon={<PencilLine />}
              title={t('drafts.empty')}
              description={t('drafts.emptyBody')}
            />
          }
        />
      )}
      {view === 'archive' && (
        <GuideList
          status="archived"
          empty={
            <EmptyState
              icon={<Archive />}
              title={t('archive.empty')}
              description={t('archive.emptyBody')}
            />
          }
        />
      )}
      <FilePreview id={openId} onClose={() => openFile(null)} />
    </motion.div>
  );
}

interface ReadingProps {
  readonly onFile: (id: string) => void;
  readonly openId: string | null;
}

/** The search, and under it either what it found or the whole centre. */
function Reading({ onFile, openId }: ReadingProps) {
  const t = useTranslations('knowledge.home');
  const { draft, setDraft, search } = useSearchParam();
  const home = useKnowledgeHome();
  return (
    <>
      <Card className="flex flex-col gap-4 p-4 sm:p-5">
        <SearchBox
          large
          value={draft}
          onChange={setDraft}
          label={t('search')}
          placeholder={t('searchPlaceholder')}
        />
        {home.data && home.data.popular.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="type-body-sm text-ink-faint">{t('popularSearch')}</span>
            {home.data.popular.map((guide) => (
              <Link
                key={guide.id}
                href={`/knowledge/guides/${guide.id}`}
                className="inline-flex min-h-8 items-center rounded-full bg-sunken px-3.5 py-1 type-body-sm text-ink transition-colors hover:bg-accent-soft hover:text-on-accent-soft pointer-coarse:min-h-10"
              >
                {guide.title}
              </Link>
            ))}
          </div>
        )}
      </Card>
      {search ? (
        <Results search={search} onFile={onFile} openId={openId} />
      ) : home.isPending ? (
        <ListSkeleton label={t('title')} />
      ) : home.isError ? (
        <LoadError error={home.error} onRetry={() => home.refetch()} />
      ) : (
        <Everything home={home.data} onFile={onFile} />
      )}
    </>
  );
}

function Everything({
  home,
  onFile,
}: {
  readonly home: KnowledgeHome;
  readonly onFile: (id: string) => void;
}) {
  const t = useTranslations('knowledge');
  const canWrite = useCanWriteGuides();
  const empty = home.departments.every((department) => department.guides === 0);
  return (
    <>
      {empty && (
        <EmptyState
          icon={<BookOpen />}
          title={t('home.emptyTitle')}
          description={canWrite ? t('home.emptyWriter') : t('home.emptyBody')}
        />
      )}
      <StartHere guides={home.startHere} />
      <Departments departments={home.departments} />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {!empty && <MostRead guides={home.popular} />}
        <RecentlyAdded items={home.recent} onFile={onFile} />
      </div>
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-dashed border-rule px-6 py-5">
        <div className="flex flex-col gap-1">
          <h2 className="type-title-md text-ink">{t('ask.title')}</h2>
          <p className="type-body-sm text-ink-muted">{t('ask.body')}</p>
        </div>
        <RequestGuide />
      </section>
    </>
  );
}

function Results({ search, onFile, openId }: ReadingProps & { readonly search: string }) {
  const t = useTranslations('knowledge');
  const nothing = (
    <p className="type-body-sm text-ink-muted">{t('results.none', { query: search })}</p>
  );
  return (
    <>
      <Section title={t('results.guides')}>
        <GuideList
          q={search}
          empty={
            <EmptyState
              icon={<SearchX />}
              title={t('results.none', { query: search })}
              description={t('results.noneBody')}
              action={<RequestGuide start={search} />}
            />
          }
        />
      </Section>
      <Section title={t('results.files')}>
        <FileList filter={{ q: search }} onOpen={onFile} openId={openId} empty={nothing} />
      </Section>
    </>
  );
}
