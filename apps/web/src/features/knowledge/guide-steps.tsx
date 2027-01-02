'use client';

import type { GuideStep } from '@oneohm/api-contracts';
import { Button, cn } from '@oneohm/design-system/web';
import { Check, Lightbulb, TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { knowledgeFileUrl } from './use-knowledge';

export const stepAnchor = (id: string) => `step-${id}`;

/** What to do, step by step. Without `onToggle` (a preview) there is nothing to tick. */
export function GuideSteps({
  steps,
  done = [],
  onToggle,
}: {
  readonly steps: readonly GuideStep[];
  readonly done?: readonly string[];
  readonly onToggle?: ((id: string) => void) | undefined;
}) {
  return (
    <ol className="flex flex-col gap-3">
      {steps.map((step, index) => (
        <Step
          key={step.id}
          step={step}
          number={index + 1}
          done={done.includes(step.id)}
          onToggle={onToggle}
        />
      ))}
    </ol>
  );
}

function Step({
  step,
  number,
  done,
  onToggle,
}: {
  readonly step: GuideStep;
  readonly number: number;
  readonly done: boolean;
  readonly onToggle: ((id: string) => void) | undefined;
}) {
  const t = useTranslations('knowledge.guide');
  return (
    <li
      id={stepAnchor(step.id)}
      className="flex scroll-mt-20 gap-3 rounded-xl border border-hairline bg-raised p-4 sm:gap-4 sm:p-5"
    >
      <span
        className={cn(
          'flex size-9 shrink-0 items-center justify-center rounded-full font-mono text-[0.875rem] font-medium transition-colors',
          done ? 'bg-on-track-tint text-on-track' : 'bg-accent-soft text-on-accent-soft',
        )}
      >
        {done ? <Check aria-hidden className="size-4" /> : number}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
          <h2 className="min-w-0 flex-1 basis-48 pt-1 type-title-md break-words text-ink">
            {step.title || t('untitledStep', { number })}
          </h2>
          {onToggle && (
            <Button
              size="sm"
              variant={done ? 'quiet' : 'secondary'}
              aria-pressed={done}
              aria-label={t('markStep', { number })}
              {...(done ? { leadingIcon: <Check aria-hidden /> } : {})}
              onClick={() => onToggle(step.id)}
            >
              {done ? t('done') : t('markDone')}
            </Button>
          )}
        </div>
        {step.body && (
          <p className="max-w-[68ch] type-body break-words whitespace-pre-line text-ink-muted">
            {step.body}
          </p>
        )}
        {step.pictureFileId && (
          <StepPicture id={step.pictureFileId} alt={t('pictureOf', { title: step.title })} />
        )}
        {step.tip && <Note kind="tip" text={step.tip} />}
        {step.warning && <Note kind="warning" text={step.warning} />}
      </div>
    </li>
  );
}

/** The step's screenshot; a press opens it full size. */
function StepPicture({ id, alt }: { readonly id: string; readonly alt: string }) {
  const t = useTranslations('knowledge.guide');
  const [failed, setFailed] = useState(false);
  if (failed) return <p className="type-body-sm text-ink-faint">{t('pictureFailed')}</p>;
  return (
    <a
      href={knowledgeFileUrl(id)}
      target="_blank"
      rel="noopener"
      className="overflow-hidden rounded-lg border border-hairline bg-sunken"
    >
      {/* biome-ignore lint/performance/noImgElement: authenticated API files cannot go through next/image. */}
      <img
        src={knowledgeFileUrl(id)}
        alt={alt}
        loading="lazy"
        onError={() => setFailed(true)}
        className="max-h-[28rem] w-full object-contain"
      />
    </a>
  );
}

const NOTES = {
  tip: { icon: Lightbulb, look: 'bg-accent-soft text-on-accent-soft' },
  warning: { icon: TriangleAlert, look: 'bg-at-risk-tint text-at-risk' },
} as const;

function Note({ kind, text }: { readonly kind: keyof typeof NOTES; readonly text: string }) {
  const t = useTranslations('knowledge.guide');
  const { icon: Icon, look } = NOTES[kind];
  return (
    <div className={cn('flex gap-3 rounded-lg px-4 py-3 type-body-sm', look)}>
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <p className="min-w-0 break-words whitespace-pre-line">
        <strong className="font-semibold">{t(kind)}</strong> {text}
      </p>
    </div>
  );
}
