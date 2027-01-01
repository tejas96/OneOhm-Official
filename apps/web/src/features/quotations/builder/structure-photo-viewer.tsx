'use client';

import type { Attachment } from '@oneohm/api-contracts';
import { IconButton } from '@oneohm/design-system/web';
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Dialog } from 'radix-ui';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { documentUrl } from '@/lib/api/upload';

const zoomLevels = [100, 125, 150, 200, 250, 300, 400] as const;

export interface PhotoSelection {
  readonly name: string;
  readonly photos: readonly Attachment[];
  readonly index: number;
}

export function StructurePhotoViewer({
  selection,
  onClose,
}: {
  readonly selection: PhotoSelection;
  readonly onClose: () => void;
}) {
  const t = useTranslations('quotations.builder.site');
  const [index, setIndex] = useState(selection.index);
  const [failed, setFailed] = useState(false);
  const [{ level, anchor }, setZoom] = useState<{
    level: number;
    anchor?: { x: number; y: number };
  }>({ level: 0 });
  const zoom = zoomLevels[level] ?? 100;
  const viewport = useRef<HTMLDivElement>(null);
  const previousZoom = useRef(100);
  const attachWheelZoom = useCallback((image: HTMLImageElement) => {
    const onWheel = (event: WheelEvent) => {
      const area = viewport.current;
      if (!area || !event.deltaY || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      const bounds = area.getBoundingClientRect();
      const point = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
      const step = event.deltaY < 0 ? 1 : -1;
      setZoom((current) => {
        const next = current.level + step;
        if (next < 0 || next >= zoomLevels.length) return current;
        return { level: next, anchor: point };
      });
    };
    // A non-passive listener lets the wheel zoom without scrolling the image.
    image.addEventListener('wheel', onWheel, { passive: false });
    return () => image.removeEventListener('wheel', onWheel);
  }, []);
  useLayoutEffect(() => {
    const area = viewport.current;
    if (!area) return;
    // Pointer zoom follows the cursor. Toolbar zoom uses the viewport center.
    const x = anchor?.x ?? area.clientWidth / 2;
    const y = anchor?.y ?? area.clientHeight / 2;
    const ratio = zoom / previousZoom.current;
    area.scrollLeft = (area.scrollLeft + x) * ratio - x;
    area.scrollTop = (area.scrollTop + y) * ratio - y;
    previousZoom.current = zoom;
  }, [zoom, anchor]);
  const { name, photos } = selection;
  const file = photos[index];
  if (!file) return null;
  const move = (step: number) => {
    if (photos.length < 2) return;
    setZoom({ level: 0 });
    setFailed(false);
    setIndex((current) => (current + step + photos.length) % photos.length);
  };
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-sm" />
        <Dialog.Content
          className="fixed top-1/2 left-1/2 z-[81] w-[min(94vw,72rem)] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl border border-hairline bg-raised text-ink shadow-e4 outline-none"
          onKeyDown={(event) => {
            if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
              event.preventDefault();
              move(event.key === 'ArrowLeft' ? -1 : 1);
            }
          }}
        >
          <header className="flex items-center justify-between gap-3 px-4 py-3">
            <Dialog.Title className="flex-1 truncate type-title-md">{name}</Dialog.Title>
            {!failed && (
              <div className="flex items-center rounded-full bg-black/5">
                <IconButton
                  label={t('zoomOut')}
                  disabled={level === 0}
                  onClick={() => setZoom({ level: level - 1 })}
                >
                  <ZoomOut />
                </IconButton>
                <button
                  type="button"
                  className="w-14 rounded-md type-body-sm tabular-nums enabled:cursor-pointer enabled:hover:underline"
                  title={t('resetZoom')}
                  aria-label={`${t('resetZoom')} (${zoom}%)`}
                  disabled={level === 0}
                  onClick={() => setZoom({ level: 0 })}
                >
                  {zoom}%
                </button>
                <IconButton
                  label={t('zoomIn')}
                  disabled={level === zoomLevels.length - 1}
                  onClick={() => setZoom({ level: level + 1 })}
                >
                  <ZoomIn />
                </IconButton>
              </div>
            )}
            <Dialog.Close asChild>
              <IconButton label={t('closePreview')}>
                <X />
              </IconButton>
            </Dialog.Close>
          </header>
          {/* biome-ignore lint/a11y/noStaticElementInteractions: Double-click is a shortcut for the keyboard-accessible zoom and reset buttons. */}
          <div
            ref={viewport}
            className="h-[min(70dvh,calc(100dvh-10rem))] overflow-auto overscroll-contain bg-black"
            onDoubleClick={(event) => {
              if (failed) return;
              if (level > 0) {
                setZoom({ level: 0 });
                return;
              }
              const bounds = event.currentTarget.getBoundingClientRect();
              setZoom({
                level: zoomLevels.indexOf(200),
                anchor: { x: event.clientX - bounds.left, y: event.clientY - bounds.top },
              });
            }}
            onPointerDown={(event) => {
              if (level && event.pointerType === 'mouse' && event.button === 0) {
                event.currentTarget.setPointerCapture(event.pointerId);
              }
            }}
            onPointerMove={(event) => {
              const area = event.currentTarget;
              if (event.pointerType === 'mouse' && area.hasPointerCapture(event.pointerId)) {
                area.scrollBy(-event.movementX, -event.movementY);
              }
            }}
          >
            {failed ? (
              <p role="alert" className="grid h-full place-items-center text-white">
                {t('unavailable')}
              </p>
            ) : (
              // biome-ignore lint/performance/noImgElement: Authenticated original, kept on this page.
              <img
                ref={attachWheelZoom}
                key={file.id}
                src={documentUrl(file.id)}
                alt={file.name}
                onError={() => setFailed(true)}
                draggable={false}
                style={{ width: `${zoom}%`, height: `${zoom}%` }}
                className="max-w-none cursor-zoom-in select-none object-contain data-zoomed:cursor-grab data-zoomed:active:cursor-grabbing"
                data-zoomed={level > 0 || undefined}
              />
            )}
          </div>
          <footer className="flex items-center gap-2 px-4 py-3">
            <Dialog.Description className="min-w-0 flex-1 truncate type-body-sm" aria-live="polite">
              {file.name}
            </Dialog.Description>
            {photos.length > 1 && (
              <>
                <IconButton label={t('previousPhoto')} onClick={() => move(-1)}>
                  <ChevronLeft />
                </IconButton>
                <span className="type-body-sm tabular-nums">
                  {index + 1} / {photos.length}
                </span>
                <IconButton label={t('nextPhoto')} onClick={() => move(1)}>
                  <ChevronRight />
                </IconButton>
              </>
            )}
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
