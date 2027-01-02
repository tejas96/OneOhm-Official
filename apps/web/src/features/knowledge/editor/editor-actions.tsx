'use client';

import { Button, Dialog, StatusPill, useToast } from '@oneohm/design-system/web';
import { Archive } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useFormatter } from '@/lib/format/use-formatter';
import type { GuideEditor } from './use-guide-editor';

/** "Draft · saved at 4:12 pm". */
export function SaveState({ editor }: { readonly editor: GuideEditor }) {
  const t = useTranslations('knowledge.editor.save');
  const format = useFormatter();
  const { status, dirty, busy, savedAt, id } = editor.state;
  const words = () => {
    if (busy) return t('saving');
    if (dirty) return t('unsaved');
    if (savedAt) return t('saved', { time: format.dateTime(savedAt, { timeStyle: 'short' }) });
    return id ? t('same') : t('never');
  };
  return (
    <span className="flex flex-wrap items-center gap-2.5 type-body-sm">
      <StatusPill
        size="sm"
        tone={status === 'published' ? 'onTrack' : 'atRisk'}
        label={t(status)}
      />
      <span aria-live="polite">{words()}</span>
    </span>
  );
}

/** Takes the guide away from readers, after a question. */
export function ArchiveButton({ editor }: { readonly editor: GuideEditor }) {
  const t = useTranslations('knowledge.editor.archive');
  const router = useRouter();
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const { store, state, uploads } = editor;
  const archive = async () => {
    const done = await store.setStatus('archived');
    setAsking(false);
    if (!done) return;
    uploads.stop();
    toast({ title: t('done'), tone: 'success' });
    router.push('/knowledge?tab=archive');
  };
  return (
    <>
      <Button
        variant="quiet"
        leadingIcon={<Archive aria-hidden />}
        disabled={state.stale}
        onClick={() => setAsking(true)}
      >
        {t('button')}
      </Button>
      <Dialog
        open={asking}
        onOpenChange={setAsking}
        size="sm"
        title={t('title')}
        footer={
          <>
            <Button variant="quiet" onClick={() => setAsking(false)}>
              {t('keep')}
            </Button>
            <Button variant="primary" pending={state.busy} onClick={() => void archive()}>
              {t('button')}
            </Button>
          </>
        }
      >
        <p className="type-body-sm text-ink-muted">{t('body')}</p>
      </Dialog>
    </>
  );
}
