'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ImagePlus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { DocumentThumb } from '@/features/documents/document-thumb';
import { STRUCTURE_KINDS_KEY, useStructureKinds } from '@/features/quotations/structure-kinds';
import { api, expectStatus } from '@/lib/api/api-client';
import { describeError } from '@/lib/api/api-error';
import { uploadStructurePhoto } from '@/lib/api/upload';

export function StructurePhotoEditor({ structureKey }: { readonly structureKey: string }) {
  const t = useTranslations('costing.sites.photos');
  const client = useQueryClient();
  const kinds = useStructureKinds();
  const photos = kinds.data?.find((kind) => kind.key === structureKey)?.photos ?? [];
  const [progress, setProgress] = useState('');
  const refresh = () => client.invalidateQueries({ queryKey: STRUCTURE_KINDS_KEY });
  const upload = useMutation({
    mutationFn: async (files: File[]) => {
      const failures: string[] = [];
      for (const [index, file] of files.entries()) {
        setProgress(t('uploading', { current: index + 1, total: files.length }));
        try {
          await uploadStructurePhoto(structureKey, file);
        } catch (error) {
          failures.push(t('failed', { name: file.name, reason: describeError(error) }));
        }
      }
      return failures;
    },
    onSettled: refresh,
  });
  const remove = useMutation({
    mutationFn: (id: string) => expectStatus(api.documents.removeDocument({ params: { id } }), 204),
    onSuccess: refresh,
  });
  const busy = upload.isPending || remove.isPending;
  return (
    <section className="flex flex-col gap-2 rounded-xl border border-hairline p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="type-body font-medium text-ink">{t('title')}</h4>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-rule px-3 py-2 type-body-sm font-medium text-accent focus-within:outline-2 focus-within:outline-focus has-disabled:opacity-50">
          <ImagePlus aria-hidden className="size-4" />
          {t('add')}
          <input
            type="file"
            className="sr-only"
            accept="image/jpeg,image/png,image/webp"
            multiple
            disabled={busy || kinds.isPending || kinds.isError}
            onChange={(event) => {
              const files = Array.from(event.target.files ?? []);
              event.target.value = '';
              if (files.length) upload.mutate(files);
            }}
          />
        </label>
      </div>
      <p className="type-body-sm text-ink-muted">{t('hint')}</p>
      {!!photos.length && (
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {photos.map((photo) => (
            <DocumentThumb
              key={photo.id}
              file={photo}
              removing={remove.isPending && remove.variables === photo.id}
              onRemove={
                busy && remove.variables !== photo.id ? undefined : () => remove.mutate(photo.id)
              }
            />
          ))}
        </ul>
      )}
      <p role="status" className="type-label text-ink-faint">
        {upload.isPending ? progress : t('formats')}
      </p>
      {kinds.isError && (
        <p role="alert" className="type-body-sm text-blocked">
          {t('loadFailed')}{' '}
          <button type="button" className="underline" onClick={() => void kinds.refetch()}>
            {t('retry')}
          </button>
        </p>
      )}
      {!!upload.data?.length && (
        <p role="alert" className="whitespace-pre-line type-body-sm text-blocked">
          {upload.data.join('\n')}
        </p>
      )}
      {remove.isError && (
        <p role="alert" className="type-body-sm text-blocked">
          {describeError(remove.error)}
        </p>
      )}
    </section>
  );
}
