'use client';

import { isPrivatePaper, privatePaperReach } from '@oneohm/domain';
import { useCan, useCurrentUser } from '@/providers/current-user';

/** What the signed-in person may do with documents (PRD 3.14). Manage covers every right. */
export interface DocumentRights {
  readonly upload: boolean;
  readonly download: boolean;
  readonly print: boolean;
  readonly manage: boolean;
}

export function useDocumentRights(): DocumentRights {
  return {
    upload: useCan('documents.upload', 'documents.manage'),
    download: useCan('documents.download', 'documents.manage'),
    print: useCan('documents.print', 'documents.manage'),
    manage: useCan('documents.manage'),
  };
}

/**
 * Whether this person's work lets them open a customer's paper of a kind (ID, bank or loan
 * papers are private). The server decides; this only hides a link that would be refused.
 */
export function useMayOpenPaper(): (category: string, onProject: boolean) => boolean {
  const { capabilities } = useCurrentUser();
  const reach = privatePaperReach((capability) => capabilities.includes(capability));
  return (category, onProject) =>
    !isPrivatePaper({ category }) || reach === 'all' || (reach === 'before_project' && !onProject);
}
