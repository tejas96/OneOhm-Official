'use client';

import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import type { GuideStep } from '@oneohm/api-contracts';
import { Button, Dialog, GroupError } from '@oneohm/design-system/web';
import { GUIDE_LIMITS } from '@oneohm/domain';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import type { PartProps } from './editor-details';
import { blankStep, changeStep, moveStep } from './guide-draft';
import { moveButtonId, StepCard } from './step-card';
import type { GuideEditor } from './use-guide-editor';

const isBlank = (step: GuideStep) =>
  !step.title.trim() && !step.body.trim() && !step.pictureFileId && !step.tip && !step.warning;

/** The steps in order: write, move, add and remove them. */
export function StepsEditor({
  draft,
  onEdit,
  errors,
  tried,
  editor,
}: PartProps & { readonly tried: boolean; readonly editor: GuideEditor }) {
  const t = useTranslations('knowledge.editor.steps');
  const { uploads, pending, addFiles } = editor;
  const [dragging, setDragging] = useState<string | null>(null);
  const [removing, setRemoving] = useState<GuideStep | null>(null);
  const [said, setSaid] = useState('');
  const focusNext = useRef<(() => void) | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
  );

  // A moved card is put in a new place on the page, which drops the focus: give it back.
  useEffect(() => {
    focusNext.current?.();
    focusNext.current = null;
  });

  const move = (from: number, to: number) => {
    onEdit((current) => moveStep(current, from, to));
    setSaid(t('moved', { from: from + 1, to: to + 1 }));
  };
  const moveByButton = (step: GuideStep, from: number, to: number) => {
    focusNext.current = () => {
      const wanted = to < from ? 'up' : 'down';
      const button = (way: 'up' | 'down') =>
        document.getElementById(moveButtonId(step.id, way)) as HTMLButtonElement | null;
      const first = button(wanted);
      (first?.disabled ? button(wanted === 'up' ? 'down' : 'up') : first)?.focus();
    };
    move(from, to);
  };
  const remove = (step: GuideStep) => {
    uploads.cancelStep(step.id);
    onEdit((current) => ({
      ...current,
      steps: current.steps.filter((item) => item.id !== step.id),
    }));
    setRemoving(null);
  };
  const dropped = ({ active, over }: DragEndEvent) => {
    setDragging(null);
    const place = (id: string | number) => draft.steps.findIndex((step) => step.id === id);
    if (over && over.id !== active.id) move(place(active.id), place(over.id));
  };
  const full = draft.steps.length >= GUIDE_LIMITS.steps;
  const lifted = draft.steps.find((step) => step.id === dragging);

  return (
    <section aria-label={t('title')} className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="type-title-md text-ink">{t('title')}</h2>
        <p className="type-body-sm text-ink-faint">{t('hint')}</p>
      </div>
      <GroupError message={errors.steps} value={draft.steps} />
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={({ active }) => setDragging(String(active.id))}
        onDragEnd={dropped}
        onDragCancel={() => setDragging(null)}
      >
        <ol className="flex flex-col gap-3">
          {draft.steps.map((step, index) => (
            <StepCard
              key={step.id}
              step={step}
              index={index}
              count={draft.steps.length}
              uploads={uploads}
              upload={pending.find(
                ({ target }) => target.kind === 'picture' && target.stepId === step.id,
              )}
              titleError={tried && !step.title.trim() ? t('needsTitle') : undefined}
              onChange={(patch) => onEdit((current) => changeStep(current, step.id, patch))}
              onMove={(to) => moveByButton(step, index, to)}
              onRemove={() => (isBlank(step) ? remove(step) : setRemoving(step))}
              onPicture={(files) => addFiles(files, { kind: 'picture', stepId: step.id })}
            />
          ))}
        </ol>
        <DragOverlay>
          {lifted && (
            <div className="rounded-xl border border-accent/40 bg-surface p-4 type-body font-medium text-ink shadow-e3">
              {lifted.title || t('untitled')}
            </div>
          )}
        </DragOverlay>
      </DndContext>
      <p aria-live="polite" className="sr-only">
        {said}
      </p>
      {full ? (
        <p className="type-body-sm text-ink-muted">{t('full', { max: GUIDE_LIMITS.steps })}</p>
      ) : (
        <button
          type="button"
          onClick={() =>
            onEdit((current) => ({ ...current, steps: [...current.steps, blankStep()] }))
          }
          className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-dashed border-rule type-body-sm font-medium text-ink-muted transition-colors hover:border-ink-faint hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <Plus aria-hidden className="size-4" />
          {t('add', { number: draft.steps.length + 1 })}
        </button>
      )}
      <Dialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        size="sm"
        title={t('removeTitle')}
        footer={
          <>
            <Button variant="quiet" onClick={() => setRemoving(null)}>
              {t('keep')}
            </Button>
            <Button variant="danger" onClick={() => removing && remove(removing)}>
              {t('remove')}
            </Button>
          </>
        }
      >
        <p className="type-body-sm break-words text-ink-muted">
          {t('removeBody', { title: removing?.title || t('untitled') })}
        </p>
      </Dialog>
    </section>
  );
}
