'use client';

import { Sheet } from '@oneohm/design-system/web';
import { useTranslations } from 'next-intl';
import { GuideBody } from '../guide-body';
import { knowledgeFileUrl } from '../use-knowledge';
import { bodyOf, type GuideDraft } from './guide-draft';

/** The guide as readers will see it, before it is published. */
export function GuidePreview({
  open,
  onOpenChange,
  draft,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly draft: GuideDraft;
}) {
  const t = useTranslations('knowledge');
  const { summary, steps, beforeStart } = bodyOf(draft);
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      width="lg"
      title={draft.title || t('drafts.untitled')}
      description={t('editor.previewNote')}
    >
      <div className="px-5 py-5 sm:px-6">
        <GuideBody
          guide={{ summary, steps, beforeStart, video: draft.video, files: [...draft.files] }}
          onFile={(id) => window.open(knowledgeFileUrl(id), '_blank', 'noopener')}
        />
      </div>
    </Sheet>
  );
}
