'use client';

import { useDraggable, useDroppable } from '@dnd-kit/core';
import type { GuideStep } from '@oneohm/api-contracts';
import { Button, cn, Field, IconButton, Input, Textarea } from '@oneohm/design-system/web';
import { GUIDE_LIMITS } from '@oneohm/domain';
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  ImagePlus,
  Lightbulb,
  Trash2,
  TriangleAlert,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ClipboardEvent } from 'react';
import { knowledgeFileUrl } from '../use-knowledge';
import { ACCEPT, PickButton } from './pick-files';
import { UploadRow } from './upload-row';
import type { Upload, UploadsStore } from './uploads-store';

export interface StepCardProps {
  readonly step: GuideStep;
  readonly index: number;
  readonly count: number;
  readonly upload: Upload | undefined;
  readonly uploads: UploadsStore;
  readonly titleError: string | undefined;
  readonly onChange: (patch: Partial<Omit<GuideStep, 'id'>>) => void;
  readonly onMove: (to: number) => void;
  readonly onRemove: () => void;
  readonly onPicture: (files: File[]) => void;
}

export const moveButtonId = (id: string, way: 'up' | 'down') => `step-${id}-${way}`;

/** One step being written: its title, words, picture, tip and warning. */
export function StepCard(props: StepCardProps) {
  const { step, index, upload, uploads, titleError, onChange, onPicture } = props;
  const t = useTranslations('knowledge.editor.step');
  const drop = useDroppable({ id: step.id });
  const from = drop.active ? Number(drop.active.data.current?.index) : index;
  const paste = (event: ClipboardEvent) => {
    const pictures = [...event.clipboardData.files].filter((file) =>
      file.type.startsWith('image/'),
    );
    if (pictures.length === 0) return;
    event.preventDefault();
    onPicture(pictures);
  };
  return (
    <li
      ref={drop.setNodeRef}
      onPaste={paste}
      className={cn(
        'relative flex flex-col gap-3 rounded-xl border border-hairline bg-raised p-4',
        // A line where the step will land: above when it moves up, below when it moves down.
        drop.isOver && from !== index && 'before:absolute before:inset-x-2 before:h-0.5',
        drop.isOver && from > index && 'before:-top-2 before:bg-accent',
        drop.isOver && from < index && 'before:-bottom-2 before:bg-accent',
      )}
    >
      <StepHead {...props} />
      <Field label={t('title')} error={titleError} hideLabel>
        <Input
          value={step.title}
          maxLength={GUIDE_LIMITS.stepTitle}
          placeholder={t('titleExample')}
          onChange={(event) => onChange({ title: event.target.value })}
        />
      </Field>
      <Field label={t('body')} hideLabel>
        <Textarea
          rows={3}
          value={step.body}
          maxLength={GUIDE_LIMITS.stepBody}
          placeholder={t('bodyExample')}
          onChange={(event) => onChange({ body: event.target.value })}
        />
      </Field>
      {upload && <UploadRow upload={upload} uploads={uploads} />}
      {step.pictureFileId && !upload && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-hairline bg-sunken/40 p-2.5">
          {/* biome-ignore lint/performance/noImgElement: authenticated API files cannot go through next/image. */}
          <img
            src={knowledgeFileUrl(step.pictureFileId)}
            alt={t('pictureAlt', { number: index + 1 })}
            className="h-20 w-32 rounded-md border border-hairline bg-raised object-contain"
          />
          <PickButton accept={ACCEPT.picture} onFiles={onPicture}>
            {t('replacePicture')}
          </PickButton>
          <Button size="sm" variant="quiet" onClick={() => onChange({ pictureFileId: null })}>
            {t('removePicture')}
          </Button>
        </div>
      )}
      <StepNote kind="tip" step={step} onChange={onChange} />
      <StepNote kind="warning" step={step} onChange={onChange} />
      <div className="flex flex-wrap gap-2">
        {!step.pictureFileId && !upload && (
          <PickButton
            accept={ACCEPT.picture}
            leadingIcon={<ImagePlus aria-hidden />}
            onFiles={onPicture}
          >
            {t('addPicture')}
          </PickButton>
        )}
        {step.tip == null && (
          <Button
            size="sm"
            leadingIcon={<Lightbulb aria-hidden />}
            onClick={() => onChange({ tip: '' })}
          >
            {t('addTip')}
          </Button>
        )}
        {step.warning == null && (
          <Button
            size="sm"
            leadingIcon={<TriangleAlert aria-hidden />}
            onClick={() => onChange({ warning: '' })}
          >
            {t('addWarning')}
          </Button>
        )}
      </div>
    </li>
  );
}

/** The step's number, its grip, and the same moves as buttons for the keyboard. */
function StepHead({ step, index, count, onMove, onRemove }: StepCardProps) {
  const t = useTranslations('knowledge.editor.step');
  const drag = useDraggable({ id: step.id, data: { index } });
  const number = index + 1;
  return (
    <div className="flex items-center gap-2">
      {/* The mouse's way to move a step; the arrow buttons do the same for the keyboard. */}
      <span
        ref={drag.setNodeRef}
        {...drag.listeners}
        aria-hidden
        title={t('drag')}
        className="-ml-1 flex size-8 cursor-grab touch-none items-center justify-center rounded-md text-ink-faint hover:bg-sunken hover:text-ink active:cursor-grabbing"
      >
        <GripVertical className="size-4" />
      </span>
      <h3 className="flex-1 type-body-sm font-medium text-ink-muted">{t('number', { number })}</h3>
      <IconButton
        id={moveButtonId(step.id, 'up')}
        size="sm"
        variant="quiet"
        label={t('up', { number })}
        disabled={index === 0}
        onClick={() => onMove(index - 1)}
      >
        <ArrowUp />
      </IconButton>
      <IconButton
        id={moveButtonId(step.id, 'down')}
        size="sm"
        variant="quiet"
        label={t('down', { number })}
        disabled={number === count}
        onClick={() => onMove(index + 1)}
      >
        <ArrowDown />
      </IconButton>
      <IconButton size="sm" variant="quiet" label={t('remove', { number })} onClick={onRemove}>
        <Trash2 />
      </IconButton>
    </div>
  );
}

function StepNote({
  kind,
  step,
  onChange,
}: Pick<StepCardProps, 'step' | 'onChange'> & { readonly kind: 'tip' | 'warning' }) {
  const t = useTranslations('knowledge.editor.step');
  const text = step[kind];
  if (text == null) return null;
  const Icon = kind === 'tip' ? Lightbulb : TriangleAlert;
  return (
    <div
      className={cn(
        'flex items-start gap-2 rounded-lg p-2.5',
        kind === 'tip' ? 'bg-accent-soft text-on-accent-soft' : 'bg-at-risk-tint text-at-risk',
      )}
    >
      <Icon aria-hidden className="mt-3 size-4 shrink-0" />
      <Textarea
        aria-label={t(kind)}
        rows={2}
        autoFocus={text === ''}
        value={text}
        maxLength={GUIDE_LIMITS.stepNote}
        placeholder={t(`${kind}Example`)}
        className="flex-1"
        onChange={(event) => onChange({ [kind]: event.target.value })}
      />
      <Button size="sm" variant="quiet" onClick={() => onChange({ [kind]: null })}>
        {t('removeNote')}
      </Button>
    </div>
  );
}
