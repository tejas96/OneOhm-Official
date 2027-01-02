'use client';

import { cn, EmptyState, PageHeader, pageEnter, TabPanel, Tabs } from '@oneohm/design-system/web';
import type { KnowledgeDepartment } from '@oneohm/domain';
import { KNOWLEDGE_SCREENS } from '@oneohm/domain';
import { ChevronRight, SearchX } from 'lucide-react';
import { motion } from 'motion/react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { BlockedPage } from '@/components/query-state';
import { useChoiceParam } from '@/lib/use-choice-param';
import { useSearchParam } from '@/lib/use-search-param';
import { DEPARTMENT_LOOK } from './department-look';
import { FileList } from './file-list';
import { FilePreview } from './file-preview';
import { GuideList } from './guide-list';
import { RequestGuide } from './request-guide';
import { SearchBox } from './search-box';
import { useFileParam } from './use-file-param';
import { useCanReadGuides, useGuides, useKnowledgeHome } from './use-knowledge';

const TABS = ['guides', 'files', 'videos'] as const;
const SCREENS = ['all', ...KNOWLEDGE_SCREENS] as const;

/** One department: its guides, files and videos. */
export function DepartmentView({ department }: { readonly department: KnowledgeDepartment }) {
  const t = useTranslations('knowledge');
  return useCanReadGuides() ? (
    <DepartmentContent department={department} />
  ) : (
    <BlockedPage title={t('title')} />
  );
}

/** Where the person is: the centre, then the department. */
export function Crumbs({
  department,
}: {
  readonly department?: KnowledgeDepartment | null | undefined;
}) {
  const t = useTranslations('knowledge');
  return (
    <nav aria-label={t('title')} className="flex flex-wrap items-center gap-1.5 type-body-sm">
      <Link href="/knowledge" className="text-accent hover:underline">
        {t('title')}
      </Link>
      {department && (
        <>
          <ChevronRight aria-hidden className="size-3.5 text-ink-faint" />
          <Link href={`/knowledge/${department}`} className="text-accent hover:underline">
            {t(`departments.${department}.name`)}
          </Link>
        </>
      )}
    </nav>
  );
}

function DepartmentContent({ department }: { readonly department: KnowledgeDepartment }) {
  const t = useTranslations('knowledge');
  const look = DEPARTMENT_LOOK[department];
  const name = t(`departments.${department}.name`);
  const [tab, setTab] = useChoiceParam('tab', TABS, 'guides');
  const [screen, setScreen] = useChoiceParam('screen', SCREENS, 'all');
  const { draft, setDraft, search } = useSearchParam();
  const [openId, openFile] = useFileParam();
  const counts = useKnowledgeHome().data?.departments.find((item) => item.key === department);
  const q = search || undefined;

  const empty = (title: string) => (
    <EmptyState
      icon={q ? <SearchX /> : <look.icon />}
      title={q ? t('results.none', { query: q }) : title}
      description={q ? t('results.noneBody') : t('department.emptyBody')}
      action={<RequestGuide start={q ?? ''} />}
    />
  );
  const files = (kind: 'file' | 'video', title: string) => (
    <FileList
      filter={{ department, kind, ...(q ? { q } : {}) }}
      onOpen={openFile}
      openId={openId}
      empty={empty(title)}
    />
  );
  return (
    <motion.div {...pageEnter} className="mx-auto flex w-full max-w-[72rem] flex-col gap-6 py-2">
      <Crumbs />
      <PageHeader
        title={
          <span className="flex items-center gap-3.5">
            <span
              className={cn(
                'flex size-11 shrink-0 items-center justify-center rounded-full',
                look.tint,
              )}
            >
              <look.icon aria-hidden className="size-[1.125rem]" />
            </span>
            {name}
          </span>
        }
        description={t(`departments.${department}.about`)}
        actions={
          <div className="w-full sm:w-72">
            <SearchBox
              value={draft}
              onChange={setDraft}
              label={t('department.search', { department: name })}
            />
          </div>
        }
      />
      <Tabs
        label={t('department.tabs')}
        value={tab}
        onValueChange={setTab}
        items={TABS.map((value) => ({
          value,
          label: t(`department.${value}`),
          ...(counts ? { count: counts[value] } : {}),
        }))}
        className="flex flex-col gap-5"
      >
        <TabPanel value="guides" className="flex flex-col gap-4">
          <ScreenChips department={department} value={screen} onChange={setScreen} />
          <GuideList
            department={department}
            q={q}
            screen={screen === 'all' ? undefined : screen}
            empty={empty(t('department.noGuides'))}
          />
        </TabPanel>
        <TabPanel value="files">{files('file', t('department.noFiles'))}</TabPanel>
        <TabPanel value="videos">{files('video', t('department.noVideos'))}</TabPanel>
      </Tabs>
      <FilePreview id={openId} onClose={() => openFile(null)} />
    </motion.div>
  );
}

type Screen = (typeof SCREENS)[number];

/** One chip for each screen this department has guides for; nothing when there is no choice. */
function ScreenChips({
  department,
  value,
  onChange,
}: {
  readonly department: KnowledgeDepartment;
  readonly value: Screen;
  readonly onChange: (next: Screen) => void;
}) {
  const t = useTranslations('knowledge.department');
  const nav = useTranslations('nav.items');
  const all = useGuides({ status: 'published', department });
  const used = SCREENS.filter(
    (screen) =>
      screen === 'all' || screen === value || all.items.some((guide) => guide.screen === screen),
  );
  if (used.length < 3 && value === 'all') return null;
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset draws a box; this is a row of chips.
    <div role="group" aria-label={t('screens')} className="flex flex-wrap gap-2">
      {used.map((screen) => (
        <button
          key={screen}
          type="button"
          aria-pressed={screen === value}
          onClick={() => onChange(screen)}
          className={cn(
            'inline-flex h-8 items-center rounded-full border px-3.5 type-body-sm transition-colors pointer-coarse:h-10',
            screen === value
              ? 'border-transparent bg-accent-soft font-medium text-on-accent-soft'
              : 'border-hairline bg-raised text-ink-muted hover:text-ink',
          )}
        >
          {screen === 'all' ? t('allScreens') : nav(screen)}
        </button>
      ))}
    </div>
  );
}
