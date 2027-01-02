'use client';

import type {
  GuideCard,
  GuideDetail,
  GuideStatus,
  GuidesQuery,
  KnowledgeFilesQuery,
  Page,
} from '@oneohm/api-contracts';
import { useToast } from '@oneohm/design-system/web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { api, expectStatus } from '@/lib/api/api-client';
import { describeError } from '@/lib/api/api-error';
import { usePagedList } from '@/lib/query/use-paged-list';
import { useCan, useCurrentUser } from '@/providers/current-user';

export const knowledgeKeys = {
  all: ['knowledge'] as const,
  home: ['knowledge', 'home'] as const,
  guides: (query: object) => ['knowledge', 'guides', query] as const,
  guide: (id: string) => ['knowledge', 'guide', id] as const,
  files: (query: object) => ['knowledge', 'files', query] as const,
  requests: ['knowledge', 'requests'] as const,
};

/** OneOhm's own people read the Knowledge Centre; partners and resellers do not. */
export const useCanReadGuides = (): boolean => useCurrentUser().kind === 'staff';
export const useCanWriteGuides = (): boolean => {
  const write = useCan('knowledge.manage');
  return useCanReadGuides() && write;
};

/** Where the browser reads a file (the API checks who asks, each time). */
export const knowledgeFileUrl = (id: string, disposition: 'inline' | 'attachment' = 'inline') =>
  `/api/v1/knowledge/files/${id}/content?disposition=${disposition}`;

export function useKnowledgeHome() {
  return useQuery({
    queryKey: knowledgeKeys.home,
    queryFn: () => expectStatus(api.knowledge.home(), 200),
  });
}

type GuideFilter = Partial<Pick<GuidesQuery, 'q' | 'department' | 'screen' | 'status'>>;

export function useGuides(filter: GuideFilter, enabled = true) {
  return usePagedList<GuideCard, Page<GuideCard>>(
    knowledgeKeys.guides(filter),
    (cursor) =>
      expectStatus(
        api.knowledge.guides({ query: { ...filter, ...(cursor ? { cursor } : {}) } }),
        200,
      ),
    { enabled },
  );
}

export function useKnowledgeFiles(filter: KnowledgeFilesQuery, enabled = true) {
  return useQuery({
    queryKey: knowledgeKeys.files(filter),
    queryFn: () => expectStatus(api.knowledge.files({ query: filter }), 200),
    placeholderData: (previous) => previous,
    enabled,
  });
}

export function useGuide(id: string) {
  return useQuery<GuideDetail>({
    queryKey: knowledgeKeys.guide(id),
    queryFn: () => expectStatus(api.knowledge.guide({ params: { id } }), 200),
  });
}

export function useGuideRequests(enabled: boolean) {
  return useQuery({
    queryKey: knowledgeKeys.requests,
    queryFn: () => expectStatus(api.knowledge.requests(), 200),
    enabled,
  });
}

export function useCloseRequest() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const t = useTranslations('knowledge.requests');
  return useMutation({
    mutationFn: (id: string) => expectStatus(api.knowledge.closeRequest({ params: { id } }), 204),
    onSuccess: () => toast({ title: t('doneToast'), tone: 'success' }),
    onError: (error) =>
      toast({ title: t('failed'), description: describeError(error), tone: 'error' }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: knowledgeKeys.requests }),
  });
}

export function useRemoveFile(onRemoved: () => void) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const t = useTranslations('knowledge.file');
  return useMutation({
    mutationFn: (id: string) => expectStatus(api.knowledge.removeFile({ params: { id } }), 204),
    onSuccess: async () => {
      onRemoved();
      toast({ title: t('removed'), tone: 'success' });
      await queryClient.invalidateQueries({ queryKey: knowledgeKeys.all });
    },
    onError: (error) =>
      toast({ title: t('removeFailed'), description: describeError(error), tone: 'error' }),
  });
}

export function useSetGuideStatus() {
  const queryClient = useQueryClient();
  return (guide: Pick<GuideDetail, 'id' | 'version'>, status: GuideStatus) =>
    expectStatus(
      api.knowledge.setGuideStatus({
        params: { id: guide.id },
        body: { status, version: guide.version },
      }),
      200,
    ).then(async (saved) => {
      queryClient.setQueryData(knowledgeKeys.guide(saved.id), saved);
      await queryClient.invalidateQueries({ queryKey: knowledgeKeys.all });
      return saved;
    });
}
