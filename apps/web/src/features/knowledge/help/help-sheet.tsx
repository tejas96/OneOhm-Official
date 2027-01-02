'use client';

import { Button, EmptyState, Sheet } from '@oneohm/design-system/web';
import type { KnowledgeScreen } from '@oneohm/domain';
import { ArrowLeft, ArrowRight, BookOpen, ExternalLink, SearchX } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { ListSkeleton, LoadError } from '@/components/query-state';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { FileList } from '../file-list';
import { GuideBody } from '../guide-body';
import { GuideFeedback } from '../guide-feedback';
import { GuideList } from '../guide-list';
import { isGone } from '../guide-view';
import { Section } from '../home-sections';
import { RequestGuide } from '../request-guide';
import { SearchBox } from '../search-box';
import { useGuideProgress } from '../use-guide-progress';
import { knowledgeFileUrl, useGuide, useKnowledgeFiles } from '../use-knowledge';

/** A file opens in its own tab, so the page under the sheet stays as it is. */
const openFile = (id: string) => window.open(knowledgeFileUrl(id), '_blank', 'noopener');

interface HelpSheetProps {
  readonly screen: KnowledgeScreen;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  /** The sheet is gone: the keyboard goes back to where it was. */
  readonly onClosed: () => void;
}

/**
 * The guides for one screen, over that screen. A guide is read right here: the form the
 * person was filling in stays open below.
 */
export function HelpSheet({ screen, open, onOpenChange, onClosed }: HelpSheetProps) {
  const t = useTranslations('knowledge.help');
  const nav = useTranslations('nav.items');
  const [guideId, setGuideId] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const search = useDebouncedValue(typed.trim(), 300);
  // The next time starts with this screen's guides again.
  const closed = () => {
    setGuideId(null);
    setTyped('');
    onClosed();
  };
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      onExitComplete={closed}
      width="lg"
      title={t('title', { screen: nav(screen) })}
      description={t('intro')}
      footer={
        guideId ? (
          <>
            <Button
              variant="quiet"
              leadingIcon={<ArrowLeft aria-hidden />}
              className="mr-auto"
              onClick={() => setGuideId(null)}
            >
              {t('back')}
            </Button>
            <Button asChild>
              <a href={`/knowledge/guides/${guideId}`} target="_blank" rel="noopener">
                {t('fullPage')}
                <ExternalLink aria-hidden className="size-4" />
              </a>
            </Button>
          </>
        ) : (
          <Button asChild>
            <Link href="/knowledge">
              {t('openCentre')}
              <ArrowRight aria-hidden className="size-4" />
            </Link>
          </Button>
        )
      }
    >
      {guideId ? (
        <HelpGuide key={guideId} id={guideId} />
      ) : (
        <div className="flex flex-col gap-6 px-5 py-5 sm:px-6">
          <SearchBox
            value={typed}
            onChange={setTyped}
            label={t('search')}
            placeholder={t('searchPlaceholder')}
            shortcut={false}
          />
          {search ? (
            <GuideList
              q={search}
              onOpen={setGuideId}
              empty={
                <EmptyState
                  icon={<SearchX />}
                  title={t('noMatch', { query: search })}
                  description={t('noMatchBody')}
                  action={<RequestGuide start={search} />}
                />
              }
            />
          ) : (
            <ScreenHelp screen={screen} onGuide={setGuideId} />
          )}
        </div>
      )}
    </Sheet>
  );
}

function ScreenHelp({
  screen,
  onGuide,
}: {
  readonly screen: KnowledgeScreen;
  readonly onGuide: (id: string) => void;
}) {
  const t = useTranslations('knowledge.help');
  const files = useKnowledgeFiles({ screen });
  return (
    <>
      <Section title={t('guides')}>
        <GuideList
          screen={screen}
          onOpen={onGuide}
          empty={
            <EmptyState
              icon={<BookOpen />}
              title={t('empty')}
              description={t('emptyBody')}
              action={<RequestGuide />}
            />
          }
        />
      </Section>
      {files.data && files.data.length > 0 && (
        <Section title={t('files')}>
          <FileList filter={{ screen }} onOpen={openFile} empty={null} />
        </Section>
      )}
    </>
  );
}

function HelpGuide({ id }: { readonly id: string }) {
  const t = useTranslations('knowledge');
  const query = useGuide(id);
  const progress = useGuideProgress(id);
  if (query.isPending) return <ListSkeleton label={t('loading')} rows={4} />;
  if (query.isError)
    return (
      <div className="px-5 py-5 sm:px-6">
        {isGone(query.error) ? (
          <EmptyState
            icon={<SearchX />}
            title={t('guide.gone')}
            description={t('guide.goneBody')}
          />
        ) : (
          <LoadError error={query.error} onRetry={() => query.refetch()} />
        )}
      </div>
    );
  const guide = query.data;
  return (
    <article className="flex flex-col gap-4 px-5 py-5 sm:px-6">
      <h2 className="type-title-lg break-words text-ink">{guide.title}</h2>
      <GuideBody
        guide={guide}
        done={guide.doneStepIds}
        onToggle={progress.toggle}
        onFile={openFile}
      />
      <GuideFeedback helpful={guide.helpful} onAnswer={progress.answer} />
    </article>
  );
}
