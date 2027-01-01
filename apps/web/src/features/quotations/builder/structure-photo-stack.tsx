'use client';

import type { Attachment } from '@oneohm/api-contracts';
import { cn } from '@oneohm/design-system/web';
import { Maximize2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { HoverCard } from 'radix-ui';
import { useState } from 'react';
import { documentThumbUrl } from '@/lib/api/upload';

/** The portal keeps the preview outside the select's scrolling viewport. */
export function StructurePhotoStack({
  name,
  photos,
  compact,
  onPreview,
}: {
  readonly name: string;
  readonly photos: readonly Attachment[];
  readonly compact: boolean;
  readonly onPreview: (index: number) => void;
}) {
  const t = useTranslations('quotations.builder.site');
  const [space, setSpace] = useState(544);
  const [open, setOpen] = useState(false);
  const visible = photos.slice(0, 3);
  const extra = photos.length - visible.length;
  const tile = cn(
    'rounded-full bg-sunken object-cover ring-2 ring-raised group-hover/photos:ring-accent',
    compact ? 'size-9' : 'size-10 sm:size-12',
  );
  const stack = (
    <span
      aria-hidden
      className="group/photos ml-auto flex shrink-0 -space-x-3 py-0.5"
      onPointerEnter={(event) => {
        if (event.pointerType === 'touch') return;
        // Leave room for the gap, arrow and viewport padding without covering the menu.
        setSpace(window.innerWidth - event.currentTarget.getBoundingClientRect().right - 56);
      }}
    >
      {visible.map((file) => (
        // biome-ignore lint/performance/noImgElement: Authenticated document thumbnails.
        <img key={file.id} src={documentThumbUrl(file.id)} alt="" className={tile} />
      ))}
      {extra > 0 && (
        <span className={cn(tile, 'grid place-items-center type-label text-ink')}>+{extra}</span>
      )}
    </span>
  );
  const enlarge = (index: number) => {
    setOpen(false);
    onPreview(index);
  };
  return (
    <HoverCard.Root open={open} onOpenChange={setOpen} openDelay={0} closeDelay={350}>
      <HoverCard.Trigger asChild>{stack}</HoverCard.Trigger>
      <HoverCard.Portal>
        <HoverCard.Content
          side={space >= 320 ? 'right' : 'top'}
          sideOffset={space >= 320 ? 24 : 8}
          collisionPadding={12}
          hideWhenDetached
          style={{ pointerEvents: 'auto', maxWidth: space >= 320 ? space : undefined }}
          // Portal events still bubble through the option. A preview must never select it.
          onPointerDown={(event) => event.stopPropagation()}
          onPointerUp={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
          className={cn(
            'z-[70] max-w-[calc(100vw-1.5rem)] rounded-2xl border border-rule bg-raised p-4 text-ink shadow-e3',
            photos.length === 1 ? 'w-80' : 'w-[34rem]',
          )}
        >
          <div className="mb-3 flex items-center justify-between gap-3">
            <span className="type-title-md">{name}</span>
            <span className="shrink-0 type-body-sm text-ink-muted">
              {t('photoCount', { count: photos.length })}
            </span>
          </div>
          <div
            className={cn(
              'grid max-h-[62dvh] gap-3 overflow-y-auto overscroll-contain',
              photos.length > 1 && 'grid-cols-2',
            )}
          >
            {photos.map((file, index) => (
              <button
                key={file.id}
                type="button"
                className="group/photo relative min-w-0 cursor-zoom-in text-left"
                aria-label={t('enlarge', { name: file.name })}
                onClick={() => enlarge(index)}
              >
                {/* biome-ignore lint/performance/noImgElement: Authenticated document thumbnails. */}
                <img
                  src={documentThumbUrl(file.id)}
                  alt=""
                  className="aspect-[4/3] max-h-[26vh] w-full rounded-lg object-cover"
                />
                <span className="absolute right-2 top-2 rounded-md bg-black/65 p-1.5 text-white group-hover/photo:bg-black/85">
                  <Maximize2 className="size-4" aria-hidden />
                </span>
                <span className="mt-2 block truncate type-body-sm">{file.name}</span>
              </button>
            ))}
          </div>
          <HoverCard.Arrow width={20} height={12} className="fill-raised" />
        </HoverCard.Content>
      </HoverCard.Portal>
    </HoverCard.Root>
  );
}
