'use client';

import { Button, Card, useToast } from '@oneohm/design-system/web';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { FormError } from '@/components/form-error';
import type { GuideEditor } from './use-guide-editor';

/** Someone else saved this guide in between. The typing stays; the writer picks what wins. */
export function StaleNotice({ editor }: { readonly editor: GuideEditor }) {
  const t = useTranslations('knowledge.editor.stale');
  const { store, state } = editor;
  const toast = useToast();
  // The writer may be far down the page, where this card does not show.
  // biome-ignore lint/correctness/useExhaustiveDependencies: said once, when the card comes.
  useEffect(() => {
    toast({ title: t('title'), description: t('toast'), tone: 'error' });
  }, []);
  return (
    <Card role="alert" className="flex flex-col gap-3 border-at-risk-solid p-5">
      <h2 className="type-title-md text-ink">{t('title')}</h2>
      <p className="type-body-sm text-ink-muted">{t('body')}</p>
      <FormError message={state.error} />
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" pending={state.busy} onClick={() => void store.keepMine()}>
          {t('keepMine')}
        </Button>
        <Button disabled={state.busy} onClick={() => void store.takeTheirs()}>
          {t('takeTheirs')}
        </Button>
        <Button asChild variant="quiet">
          <a href={`/knowledge/guides/${state.id}`} target="_blank" rel="noopener">
            {t('look')}
          </a>
        </Button>
      </div>
    </Card>
  );
}

/** After "Save mine" on a guide that is no draft any more: nothing went out yet. */
export function HeldNotice({ held }: { readonly held: 'published' | 'archived' }) {
  const t = useTranslations('knowledge.editor.held');
  return (
    <Card role="alert" className="flex flex-col gap-2 border-at-risk-solid p-5">
      <h2 className="type-title-md text-ink">{t(`${held}.title`)}</h2>
      <p className="type-body-sm text-ink-muted">{t(`${held}.body`)}</p>
    </Card>
  );
}
