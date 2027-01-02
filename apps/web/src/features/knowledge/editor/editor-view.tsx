'use client';

import type { GuideDetail } from '@oneohm/api-contracts';
import { Button, EmptyState, PageHeader, useToast } from '@oneohm/design-system/web';
import { publishProblems } from '@oneohm/domain';
import { useQuery } from '@tanstack/react-query';
import { Archive, Eye } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { BlockedPage, ListSkeleton, LoadError } from '@/components/query-state';
import { UnsavedMark } from '@/components/unsaved-guard';
import { api, expectStatus } from '@/lib/api/api-client';
import { isRecordId } from '@/lib/record-id';
import { Crumbs } from '../crumbs';
import { GuideGone, isGone } from '../guide-view';
import { useCanWriteGuides } from '../use-knowledge';
import { ArchiveButton, SaveState } from './editor-actions';
import { EditorDetails } from './editor-details';
import { EditorSide } from './editor-side';
import { FilesEditor, VideoEditor } from './files-editor';
import { emptyDraft, readyList } from './guide-draft';
import { GuidePreview } from './guide-preview';
import { HeldNotice, StaleNotice } from './stale-notice';
import { StepsEditor } from './steps-editor';
import { type GuideEditor, useGuideEditor } from './use-guide-editor';

/** The id in the address of a guide that was first saved on this very page. */
const idInPath = (path: string): string | null => {
  const id = /^\/knowledge\/guides\/([^/]+)\/edit$/.exec(path)?.[1];
  return id && isRecordId(id) ? id : null;
};

/** Writes a new guide, or changes one. */
export function EditorView({ id }: { readonly id: string | null }) {
  const t = useTranslations('knowledge');
  const path = usePathname();
  // Back and Forward can show the "new" page under a saved guide's address: open that guide.
  const [openId] = useState(() => id ?? idInPath(path));
  const canWrite = useCanWriteGuides();
  if (!canWrite) return <BlockedPage title={t('title')} />;
  return openId ? <SavedGuide id={openId} /> : <NewGuide />;
}

function NewGuide() {
  const asked = useSearchParams().get('title')?.slice(0, 120) ?? '';
  return <Editor guide={null} title={asked} />;
}

function SavedGuide({ id }: { readonly id: string }) {
  const t = useTranslations('knowledge');
  // Read once and never from a copy kept in memory: an old version could not be saved.
  const query = useQuery({
    queryKey: ['knowledge-editor', id],
    queryFn: () => expectStatus(api.knowledge.guide({ params: { id } }), 200),
    gcTime: 0,
    staleTime: Number.POSITIVE_INFINITY,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  if (query.isPending) return <ListSkeleton label={t('loading')} />;
  if (query.isError)
    return isGone(query.error) ? (
      <GuideGone />
    ) : (
      <LoadError error={query.error} onRetry={() => query.refetch()} />
    );
  if (query.data.status === 'archived')
    return (
      <div className="mx-auto flex w-full max-w-[72rem] flex-col gap-6 py-2">
        <Crumbs department={query.data.department} />
        <EmptyState
          icon={<Archive />}
          title={t('editor.archived')}
          description={t('editor.archivedBody')}
          action={
            <Button asChild>
              <Link href={`/knowledge/guides/${id}`}>{t('editor.openGuide')}</Link>
            </Button>
          }
        />
      </div>
    );
  return <Editor guide={query.data} />;
}

/** The words for what is missing, by field. Shown after the first try to publish. */
function useMissing(editor: GuideEditor, tried: boolean): Record<string, string> {
  const t = useTranslations('knowledge.editor.missing');
  if (!tried) return {};
  const { draft } = editor.state;
  const missing = Object.fromEntries(
    publishProblems(draft)
      .filter((problem) => problem !== 'step_title')
      .map((problem) => [problem, t(problem)]),
  );
  if (draft.audience === 'roles' && draft.roleKeys.length === 0) missing.roleKeys = t('roles');
  return missing;
}

function Editor({
  guide,
  title = '',
}: {
  readonly guide: GuideDetail | null;
  readonly title?: string;
}) {
  const t = useTranslations('knowledge.editor');
  const router = useRouter();
  const toast = useToast();
  const [start] = useState(() => ({ ...emptyDraft(), title }));
  const editor = useGuideEditor(guide, start);
  const { store, state, pending } = editor;
  const [tried, setTried] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const live = state.status === 'published';
  const errors = { ...state.fieldErrors, ...useMissing(editor, tried) };

  const publish = async () => {
    setTried(true);
    if (readyList(state.draft, pending.length > 0).some((item) => !item.ok)) {
      toast({ title: t('notReady'), description: t('notReadyBody'), tone: 'error' });
      return;
    }
    setPublishing(true);
    const done = live
      ? (await store.save()) && store.get().id
      : (await store.setStatus('published'))?.id;
    setPublishing(false);
    if (!done) return;
    toast({ title: live ? t('changesSaved') : t('published'), tone: 'success' });
    router.push(`/knowledge/guides/${done}`);
  };
  const main = (
    <Button
      variant="primary"
      pending={publishing}
      disabled={state.stale}
      onClick={() => void publish()}
    >
      {live ? t('saveChanges') : t('publish')}
    </Button>
  );
  return (
    <div className="mx-auto flex w-full max-w-[72rem] flex-col gap-6 py-2">
      <UnsavedMark dirty={state.dirty || pending.length > 0} />
      <Crumbs department={state.draft.department} />
      <PageHeader
        title={guide ? t('editTitle') : t('newTitle')}
        description={<SaveState editor={editor} />}
        actions={
          <>
            {state.id && <ArchiveButton editor={editor} />}
            <Button leadingIcon={<Eye aria-hidden />} onClick={() => setPreviewing(true)}>
              {t('preview')}
            </Button>
            {!live && (
              <Button disabled={state.stale} onClick={() => void store.save()}>
                {t('saveDraft')}
              </Button>
            )}
            {main}
          </>
        }
      />
      {state.held && <HeldNotice held={state.held} />}
      {state.stale ? <StaleNotice editor={editor} /> : <FormError message={state.error} />}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="flex min-w-0 flex-col gap-5">
          <EditorDetails draft={state.draft} onEdit={store.edit} errors={errors} />
          <VideoEditor editor={editor} errors={errors} />
          <StepsEditor
            draft={state.draft}
            onEdit={store.edit}
            errors={errors}
            tried={tried}
            editor={editor}
          />
          <FilesEditor editor={editor} errors={errors} />
        </div>
        <EditorSide editor={editor} errors={errors} action={main} />
      </div>
      <GuidePreview open={previewing} onOpenChange={setPreviewing} draft={state.draft} />
    </div>
  );
}
