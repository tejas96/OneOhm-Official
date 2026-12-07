'use client';

import { Avatar, Button, cn } from '@oneohm/design-system/web';
import { PROFILE_PHOTO_FILE_TYPES, PROFILE_PHOTO_MAX_BYTES } from '@oneohm/domain';
import { ImagePlus, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ChangeEvent, useId, useState } from 'react';
import { swatchFor } from '@/lib/format/contact';

/** Whether a picked file can be a profile photo; null when it can. */
export function photoProblem(file: Pick<File, 'type' | 'size'>): 'wrongType' | 'tooBig' | null {
  if (!(PROFILE_PHOTO_FILE_TYPES as readonly string[]).includes(file.type)) return 'wrongType';
  if (file.size > PROFILE_PHOTO_MAX_BYTES) return 'tooBig';
  return null;
}

/**
 * The square photo (or initials) at the top of the person form, with Add / Change and
 * Remove. The file is checked here (type, 5 MB) before anything is sent.
 */
export function PhotoPicker({
  name,
  personKey,
  src,
  pending,
  hint,
  error,
  onPick,
  onRemove,
}: {
  readonly name: string;
  /** Keeps the initials colour the same as everywhere else (the person's id). */
  readonly personKey: string;
  /** What to show: a web address or a local preview; null shows initials. */
  readonly src: string | null;
  readonly pending: boolean;
  readonly hint: string;
  /** A failed upload or removal, from the caller. */
  readonly error?: string | null;
  readonly onPick: (file: File) => void;
  readonly onRemove: () => void;
}) {
  const t = useTranslations('team.profile.photo');
  const inputId = useId();
  const hintId = useId();
  const [problem, setProblem] = useState<'wrongType' | 'tooBig' | null>(null);

  const picked = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const found = photoProblem(file);
    setProblem(found);
    if (!found) onPick(file);
  };
  const message = problem ? t(problem) : (error ?? null);

  return (
    <div className="flex items-center gap-4">
      <span className="relative size-20 shrink-0 overflow-hidden rounded-xl border border-hairline bg-sunken">
        {src ? (
          // biome-ignore lint/performance/noImgElement: signed-in API files and local previews cannot go through next/image.
          <img src={src} alt={t('alt', { name })} className="size-full object-cover" />
        ) : (
          <Avatar
            name={name || '?'}
            swatch={swatchFor(personKey)}
            size="lg"
            className="size-full rounded-none text-xl"
          />
        )}
      </span>
      <div className="flex min-w-0 flex-col gap-2">
        <p className="type-label font-medium text-ink">{t('label')}</p>
        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor={inputId}
            className={cn(
              'inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border border-rule bg-raised px-3 text-[0.8125rem] font-medium text-ink shadow-e1 hover:bg-surface',
              'focus-within:outline-2 focus-within:outline-focus pointer-coarse:h-11',
              pending && 'pointer-events-none opacity-50',
            )}
          >
            <ImagePlus aria-hidden className="size-4" />
            {src ? t('replace') : t('upload')}
            <input
              id={inputId}
              type="file"
              accept={PROFILE_PHOTO_FILE_TYPES.join(',')}
              onChange={picked}
              disabled={pending}
              aria-describedby={hintId}
              className="sr-only"
            />
          </label>
          {src && (
            <Button
              size="sm"
              variant="quiet"
              leadingIcon={<Trash2 />}
              onClick={onRemove}
              pending={pending}
            >
              {t('remove')}
            </Button>
          )}
        </div>
        <p
          id={hintId}
          role={message ? 'alert' : undefined}
          className={cn('type-body-sm', message ? 'text-overdue' : 'text-ink-faint')}
        >
          {message ?? hint}
        </p>
      </div>
    </div>
  );
}
