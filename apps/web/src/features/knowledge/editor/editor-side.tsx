'use client';

import { Card, Checkbox, cn } from '@oneohm/design-system/web';
import { Check, Circle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { AudiencePicker } from './audience-picker';
import { readyList } from './guide-draft';
import type { GuideEditor } from './use-guide-editor';

/** Beside the words: who may read the guide, and what it still needs. */
export function EditorSide({
  editor,
  errors,
  action,
}: {
  readonly editor: GuideEditor;
  readonly errors: Readonly<Record<string, string>>;
  /** The main button again, for a narrow screen where the top is far away. */
  readonly action: ReactNode;
}) {
  const t = useTranslations('knowledge.editor');
  const nav = useTranslations('nav.items');
  const { store, state, pending } = editor;
  const { draft } = state;
  return (
    <aside className="flex flex-col gap-3 lg:sticky lg:top-9">
      <Card className="flex flex-col gap-3 p-4">
        <h2 className="type-overline text-ink-faint uppercase">{t('audience.title')}</h2>
        <AudiencePicker
          value={draft}
          error={errors.roleKeys}
          onChange={({ audience, roleKeys }) =>
            store.edit((current) => ({ ...current, audience, roleKeys }))
          }
        />
        <div className="border-t border-hairline pt-3">
          <Checkbox
            checked={draft.pinned}
            onCheckedChange={(pinned) => store.edit((current) => ({ ...current, pinned }))}
            label={t('pin')}
            description={t('pinHint')}
          />
        </div>
      </Card>
      <Card className="flex flex-col gap-3 p-4">
        <h2 className="type-overline text-ink-faint uppercase">{t('ready.title')}</h2>
        <ul className="flex flex-col gap-2">
          {readyList(draft, pending.length > 0).map(({ key, ok }) => (
            <li
              key={key}
              className={cn(
                'flex items-start gap-2 type-body-sm',
                ok ? 'text-ink' : 'text-ink-muted',
              )}
            >
              {ok ? (
                <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-on-track" />
              ) : (
                <Circle aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-faint" />
              )}
              <span>
                {key === 'uploads' && !ok ? t('ready.uploading') : t(`ready.${key}`)}
                <span className="sr-only">{ok ? t('ready.done') : t('ready.missing')}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="type-body-sm text-ink-faint">
          {draft.screen ? t('ready.noteScreen', { screen: nav(draft.screen) }) : t('ready.note')}
        </p>
        <div className="lg:hidden">{action}</div>
      </Card>
    </aside>
  );
}
