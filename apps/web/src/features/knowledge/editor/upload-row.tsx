'use client';

import { Button, IconButton } from '@oneohm/design-system/web';
import { RotateCcw, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { fileSize } from '@/features/documents/document-row';
import { FileTag } from '../rows';
import { hasFailed, type Upload, type UploadsStore } from './uploads-store';

/** A file on its way up: how far it is, or what went wrong and what to do. */
export function UploadRow({
  upload,
  uploads,
}: {
  readonly upload: Upload;
  readonly uploads: UploadsStore;
}) {
  const t = useTranslations('knowledge.editor.upload');
  const percent = Math.round(upload.progress * 100);
  const failed = hasFailed(upload);
  const words = upload.problem ? t(upload.problem) : upload.error;
  return (
    <div className="flex items-center gap-3 rounded-lg border border-hairline bg-sunken/40 px-3 py-2.5">
      <FileTag contentType={upload.file.type} />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="truncate type-body-sm text-ink">{upload.file.name}</span>
        {failed ? (
          <span role="alert" className="type-body-sm text-overdue">
            {words}
          </span>
        ) : (
          <span
            role="progressbar"
            aria-label={t('progress', { name: upload.file.name })}
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="block h-1.5 overflow-hidden rounded-full bg-sunken"
          >
            <span
              className="block h-full rounded-full bg-accent transition-[width]"
              style={{ width: `${percent}%` }}
            />
          </span>
        )}
      </div>
      {!failed && (
        <span className="shrink-0 font-mono text-[0.75rem] text-ink-faint">
          {percent === 100 ? t('checking') : `${percent}% · ${fileSize(upload.file.size)}`}
        </span>
      )}
      {failed && upload.retryable && (
        <Button
          size="sm"
          leadingIcon={<RotateCcw aria-hidden />}
          onClick={() => uploads.retry(upload.key)}
        >
          {t('retry')}
        </Button>
      )}
      <IconButton
        size="sm"
        variant="quiet"
        label={failed ? t('dismiss') : t('cancel')}
        onClick={() => uploads.cancel(upload.key)}
      >
        <X />
      </IconButton>
    </div>
  );
}
