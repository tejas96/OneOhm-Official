'use client';

import type { GuideDetail, KnowledgeFile } from '@oneohm/api-contracts';
import { useToast } from '@oneohm/design-system/web';
import { GUIDE_LIMITS } from '@oneohm/domain';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { api, expectStatus } from '@/lib/api/api-client';
import { uploadKnowledgeFile } from '@/lib/api/upload';
import { knowledgeKeys } from '../use-knowledge';
import { changeStep, draftOf, type GuideDraft } from './guide-draft';
import { createGuideStore, type GuideSender } from './guide-store';
import { createUploads, type UploadTarget } from './uploads-store';
import { videoLength } from './video-length';

const sender: GuideSender = {
  create: (body) => expectStatus(api.knowledge.createGuide({ body }), 201),
  update: (id, body) => expectStatus(api.knowledge.updateGuide({ params: { id }, body }), 200),
  setStatus: (id, body) =>
    expectStatus(api.knowledge.setGuideStatus({ params: { id }, body }), 200),
  read: (id) => expectStatus(api.knowledge.guide({ params: { id } }), 200),
};

/** The finished file takes its place in the guide. */
function place(draft: GuideDraft, target: UploadTarget, file: KnowledgeFile): GuideDraft {
  if (target.kind === 'video') return { ...draft, video: file };
  if (target.kind === 'picture')
    return changeStep(draft, target.stepId, { pictureFileId: file.id });
  return { ...draft, files: [...draft.files, file] };
}

/** One guide being written: its words, its saves and its files. */
export function useGuideEditor(guide: GuideDetail | null, start: GuideDraft) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const t = useTranslations('knowledge.editor');

  const [{ store, uploads }] = useState(() => {
    const store = createGuideStore({
      start: guide ? draftOf(guide) : start,
      guide,
      sender,
      onSaved: (saved) => {
        queryClient.setQueryData(knowledgeKeys.guide(saved.id), saved);
        void queryClient.invalidateQueries({ queryKey: knowledgeKeys.all });
        // The first save of a new guide gives it an address; a reload then opens this draft.
        const address = `/knowledge/guides/${saved.id}/edit`;
        if (window.location.pathname === '/knowledge/guides/new')
          window.history.replaceState(null, '', address);
      },
    });
    const uploads = createUploads({
      send: async (file, { signal, onProgress }) =>
        uploadKnowledgeFile(file, { durationSeconds: await videoLength(file) }, onProgress, signal),
      onDone: (target, file) => store.edit((draft) => place(draft, target, file)),
    });
    return { store, uploads };
  });

  useEffect(() => {
    store.begin();
    return () => {
      store.stop();
      uploads.stop();
    };
  }, [store, uploads]);

  const state = useSyncExternalStore(store.subscribe, store.get, store.get);
  const pending = useSyncExternalStore(uploads.subscribe, uploads.get, uploads.get);

  const addFiles = (files: Iterable<File>, target: UploadTarget) => {
    const list = [...files];
    if (target.kind !== 'file') return uploads.add(list.slice(0, 1), target);
    const waiting = pending.filter((upload) => upload.target.kind === 'file').length;
    const room = GUIDE_LIMITS.files - state.draft.files.length - waiting;
    if (list.length > room) toast({ title: t('tooManyFiles', { max: GUIDE_LIMITS.files }) });
    uploads.add(list.slice(0, Math.max(0, room)), target);
  };

  return { store, state, uploads, pending, addFiles };
}

export type GuideEditor = ReturnType<typeof useGuideEditor>;
