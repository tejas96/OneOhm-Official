'use client';

import {
  Button,
  Card,
  Field,
  IconButton,
  Input,
  Select,
  Textarea,
} from '@oneohm/design-system/web';
import {
  GUIDE_LIMITS,
  KNOWLEDGE_DEPARTMENTS,
  KNOWLEDGE_SCREENS,
  type KnowledgeScreen,
} from '@oneohm/domain';
import { Plus, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type GuideDraft, newId } from './guide-draft';

export interface PartProps {
  readonly draft: GuideDraft;
  readonly onEdit: (change: (draft: GuideDraft) => GuideDraft) => void;
  readonly errors: Readonly<Record<string, string>>;
}

/** What the guide is called, where it belongs, and what to keep ready. */
export function EditorDetails({ draft, onEdit, errors }: PartProps) {
  const t = useTranslations('knowledge.editor');
  const departments = useTranslations('knowledge.departments');
  const nav = useTranslations('nav.items');
  const set = (patch: Partial<GuideDraft>) => onEdit((current) => ({ ...current, ...patch }));
  return (
    <Card className="flex flex-col gap-5 p-5">
      <Field label={t('title')} hint={t('titleHint')} error={errors.title} required>
        <Input
          value={draft.title}
          maxLength={GUIDE_LIMITS.title}
          placeholder={t('titleExample')}
          onChange={(event) => set({ title: event.target.value })}
        />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t('department')} error={errors.department} required>
          <Select
            value={draft.department ?? undefined}
            onValueChange={(department) => set({ department })}
            placeholder={t('pickDepartment')}
            options={KNOWLEDGE_DEPARTMENTS.map((value) => ({
              value,
              label: departments(`${value}.name`),
            }))}
          />
        </Field>
        <Field label={t('screen')} hint={t('screenHint')} error={errors.screen}>
          <Select<KnowledgeScreen | 'none'>
            value={draft.screen ?? 'none'}
            onValueChange={(screen) => set({ screen: screen === 'none' ? null : screen })}
            options={[
              { value: 'none', label: t('noScreen') },
              ...KNOWLEDGE_SCREENS.map((value) => ({ value, label: nav(value) })),
            ]}
          />
        </Field>
      </div>
      <Field label={t('summary')} hint={t('summaryHint')} error={errors.summary} required>
        <Textarea
          rows={2}
          value={draft.summary}
          maxLength={GUIDE_LIMITS.summary}
          onChange={(event) => set({ summary: event.target.value })}
        />
      </Field>
      <BeforeStart draft={draft} onEdit={onEdit} />
    </Card>
  );
}

/** Short lines of what the reader must have before step 1. */
function BeforeStart({ draft, onEdit }: Pick<PartProps, 'draft' | 'onEdit'>) {
  const t = useTranslations('knowledge.editor');
  const lines = draft.beforeStart;
  const set = (next: GuideDraft['beforeStart']) =>
    onEdit((current) => ({ ...current, beforeStart: next }));
  const add = () => set([...lines, { id: newId(), text: '' }]);
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="type-label text-ink-muted">{t('beforeStart')}</legend>
      <p className="type-body-sm text-ink-faint">{t('beforeStartHint')}</p>
      {lines.map((line, index) => (
        <div key={line.id} className="flex items-center gap-2">
          <Input
            aria-label={t('beforeStartLine', { number: index + 1 })}
            value={line.text}
            maxLength={GUIDE_LIMITS.beforeStartItem}
            // A new line is there to be typed in.
            autoFocus={line.text === ''}
            className="flex-1"
            onChange={(event) =>
              set(
                lines.map((item) =>
                  item.id === line.id ? { ...item, text: event.target.value } : item,
                ),
              )
            }
          />
          <IconButton
            variant="quiet"
            label={t('removeLine', { number: index + 1 })}
            onClick={() => set(lines.filter((item) => item.id !== line.id))}
          >
            <X />
          </IconButton>
        </div>
      ))}
      {lines.length < GUIDE_LIMITS.beforeStart && (
        <Button
          size="sm"
          variant="quiet"
          leadingIcon={<Plus aria-hidden />}
          className="self-start"
          onClick={add}
        >
          {t('addLine')}
        </Button>
      )}
    </fieldset>
  );
}
