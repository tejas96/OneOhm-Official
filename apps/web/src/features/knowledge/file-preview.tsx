'use client';

import type { ListedFile } from '@oneohm/api-contracts';
import { Button, Dialog, EmptyState, Sheet, Skeleton } from '@oneohm/design-system/web';
import { Download, ExternalLink, FileQuestion, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { LoadError } from '@/components/query-state';
import { fileSize } from '@/features/documents/document-row';
import { isRecordId } from '@/lib/record-id';
import { usePdfUrl } from '@/lib/use-pdf-url';
import { FileTag, useShortDay } from './rows';
import {
  knowledgeFileUrl,
  useCanWriteGuides,
  useKnowledgeFiles,
  useRemoveFile,
} from './use-knowledge';

/** The file itself: the picture, the video, the PDF, or a word that it must be downloaded. */
function FileMedia({ file }: { readonly file: ListedFile }) {
  const t = useTranslations('knowledge.file');
  const url = knowledgeFileUrl(file.id);
  const isPdf = file.contentType === 'application/pdf';
  const pdf = usePdfUrl(isPdf ? url : null);
  const [failed, setFailed] = useState(false);
  if (file.contentType.startsWith('video/') && !failed)
    return (
      // biome-ignore lint/a11y/useMediaCaption: a screen recording; its steps are written in the guide.
      <video
        controls
        playsInline
        preload="metadata"
        src={url}
        aria-label={file.name}
        onError={() => setFailed(true)}
        className="max-h-[55dvh] w-full bg-black object-contain"
      />
    );
  if (file.contentType.startsWith('image/') && !failed)
    return (
      // biome-ignore lint/performance/noImgElement: authenticated API files cannot go through next/image.
      <img
        src={url}
        alt={file.name}
        onError={() => setFailed(true)}
        className="max-h-[55dvh] w-full bg-sunken object-contain"
      />
    );
  if (isPdf && pdf.url)
    return <iframe src={pdf.url} title={file.name} className="h-[52dvh] w-full bg-sunken" />;
  if (isPdf && !pdf.failed)
    return (
      <div role="status" className="h-[52dvh] w-full">
        <span className="sr-only">{t('pdfLoading')}</span>
        <Skeleton className="size-full rounded-none" />
      </div>
    );
  return (
    <div className="flex flex-col items-center gap-3 bg-sunken px-6 py-12 text-center">
      <FileTag contentType={file.contentType} />
      <p className="type-body-sm text-ink-muted">{t('noInline')}</p>
    </div>
  );
}

/** "1.2 MB · added 2 Dec by Priya"; no name when that person left. */
function Added({ file }: { readonly file: ListedFile }) {
  const t = useTranslations('knowledge.file');
  const day = useShortDay();
  const facts = { size: fileSize(file.sizeBytes), date: day(file.createdAt) };
  return file.uploadedByName
    ? t('addedBy', { ...facts, name: file.uploadedByName })
    : t('added', facts);
}

/** Download, full screen, and for writers: remove a file that no guide uses. */
function FileActions({
  file,
  onRemove,
}: {
  readonly file: ListedFile;
  readonly onRemove: (() => void) | null;
}) {
  const t = useTranslations('knowledge.file');
  const canWrite = useCanWriteGuides();
  return (
    <>
      {canWrite && onRemove && file.usedIn.length === 0 && (
        <Button
          variant="quiet"
          leadingIcon={<Trash2 aria-hidden />}
          onClick={onRemove}
          className="mr-auto"
        >
          {t('remove')}
        </Button>
      )}
      <Button asChild>
        <a href={knowledgeFileUrl(file.id, 'attachment')} download={file.name}>
          <Download aria-hidden className="size-4" />
          {t('download')}
        </a>
      </Button>
      <Button asChild variant="primary">
        <a href={knowledgeFileUrl(file.id)} target="_blank" rel="noopener">
          <ExternalLink aria-hidden className="size-4" />
          {t('openFull')}
        </a>
      </Button>
    </>
  );
}

/** A file opened from a list: what it holds, a download, and the guides that use it. */
export function FilePreview({
  id,
  removable = true,
  onClose,
}: {
  readonly id: string | null;
  /** False inside a guide: its files are taken out in the editor. */
  readonly removable?: boolean;
  readonly onClose: () => void;
}) {
  const t = useTranslations('knowledge.file');
  const [kept, setKept] = useState(id);
  if (id && id !== kept) setKept(id);
  const wanted = id ?? kept;
  const valid = isRecordId(wanted);
  const query = useKnowledgeFiles(valid ? { id: wanted } : {}, valid);
  const file = query.data?.find((item) => item.id === wanted);
  const [confirming, setConfirming] = useState(false);
  const remove = useRemoveFile(() => {
    setConfirming(false);
    onClose();
  });
  return (
    <>
      <Sheet
        open={id !== null}
        onOpenChange={(open) => !open && onClose()}
        width="lg"
        title={file?.name ?? t('kinds.file')}
        description={file && <Added file={file} />}
        footer={
          file && (
            <FileActions file={file} onRemove={removable ? () => setConfirming(true) : null} />
          )
        }
      >
        {valid && query.isError ? (
          <LoadError error={query.error} onRetry={() => query.refetch()} />
        ) : file ? (
          <div className="flex flex-col gap-6">
            <div className="overflow-hidden rounded-lg border border-hairline">
              <FileMedia key={file.id} file={file} />
            </div>
            {file.usedIn.length > 0 && (
              <section className="flex flex-col gap-1">
                <h3 className="type-overline text-ink-faint uppercase">{t('usedInTitle')}</h3>
                {file.usedIn.map((guide) => (
                  <Link
                    key={guide.id}
                    href={`/knowledge/guides/${guide.id}`}
                    className="-mx-2 rounded-md px-2 py-2 type-body text-accent hover:bg-sunken/70"
                  >
                    {guide.title}
                  </Link>
                ))}
              </section>
            )}
          </div>
        ) : valid && query.isFetching ? (
          <Skeleton className="h-[52dvh] w-full rounded-lg" />
        ) : (
          <EmptyState icon={<FileQuestion />} title={t('gone')} description={t('goneBody')} />
        )}
      </Sheet>
      <Dialog
        open={confirming}
        onOpenChange={setConfirming}
        size="sm"
        title={t('removeTitle')}
        description={t('removeBody')}
        footer={
          <>
            <Button variant="quiet" onClick={() => setConfirming(false)}>
              {t('keep')}
            </Button>
            <Button
              variant="danger"
              pending={remove.isPending}
              onClick={() => file && remove.mutate(file.id)}
            >
              {t('remove')}
            </Button>
          </>
        }
      />
    </>
  );
}
