'use client';

import type { GuideDetail, GuideProgressInput } from '@oneohm/api-contracts';
import { useToast } from '@oneohm/design-system/web';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { api, expectStatus } from '@/lib/api/api-client';
import { describeError } from '@/lib/api/api-error';
import { type Answers, createKeeper, toggleStep } from './progress';
import { knowledgeKeys } from './use-knowledge';

/**
 * The reader's own ticks and answer. They show at once and go back if the save fails; saves
 * of one guide go out one after the other, so the last press is the one that stays.
 */
export function useGuideProgress(id: string) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const t = useTranslations('knowledge.guide');
  const key = knowledgeKeys.guide(id);
  const [keeper] = useState(createKeeper);
  const show = (answers: Answers | null) =>
    answers &&
    queryClient.setQueryData<GuideDetail>(
      key,
      (guide) =>
        guide && { ...guide, doneStepIds: [...answers.doneStepIds], helpful: answers.helpful },
    );
  const save = useMutation({
    scope: { id: `knowledge-progress-${id}` },
    mutationFn: (body: GuideProgressInput) =>
      expectStatus(api.knowledge.saveProgress({ params: { id }, body }), 204),
    // Here and not on `mutate`, which answers only for the last press.
    onSuccess: (_, body) => void show(keeper.saved(body)),
    onError: (error) => {
      show(keeper.failed());
      toast({ title: t('notSaved'), description: describeError(error), tone: 'error' });
    },
  });
  const change = (patch: (guide: GuideDetail) => GuideProgressInput) => {
    const before = queryClient.getQueryData<GuideDetail>(key);
    if (!before) return;
    const body = patch(before);
    void queryClient.cancelQueries({ queryKey: key });
    queryClient.setQueryData<GuideDetail>(key, {
      ...before,
      doneStepIds: body.doneStepIds ?? before.doneStepIds,
      helpful: body.helpful === undefined ? before.helpful : body.helpful,
    });
    keeper.sending(before);
    save.mutate(body);
  };
  return {
    toggle: (stepId: string) =>
      change((guide) => ({ doneStepIds: toggleStep(guide.doneStepIds, stepId) })),
    answer: (helpful: boolean | null) => change(() => ({ helpful })),
  };
}
