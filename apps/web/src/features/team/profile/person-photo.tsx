'use client';

import { useToast } from '@oneohm/design-system/web';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { api, expectStatus } from '@/lib/api/api-client';
import { describeError } from '@/lib/api/api-error';
import { PEOPLE_KEY } from '../use-team';
import { PhotoPicker } from './photo-picker';

/** A photo path from the API (`/v1/documents/…`) as a web address. */
export const photoAddress = (photoUrl: string | null | undefined): string | null =>
  photoUrl ? (/^https?:\/\//.test(photoUrl) ? photoUrl : `/api${photoUrl}`) : null;

/** Sends a profile photo for someone already on the team; answers the new photo path. */
export async function uploadPersonPhoto(personId: string, file: File): Promise<string | null> {
  const body = new FormData();
  body.append('file', file, file.name);
  const saved = await expectStatus(
    api.people.uploadPersonPhoto({ params: { id: personId }, body }),
    201,
  );
  return saved.photoUrl;
}

/** The photo of someone on the team: each pick or removal is saved straight away. */
export function PersonPhoto({
  personId,
  name,
  photoUrl,
}: {
  readonly personId: string;
  readonly name: string;
  readonly photoUrl: string | null;
}) {
  const t = useTranslations('team.profile.photo');
  const toast = useToast();
  const client = useQueryClient();
  const [current, setCurrent] = useState(photoUrl);
  useEffect(() => setCurrent(photoUrl), [photoUrl]);

  const done = async (next: string | null, title: string) => {
    setCurrent(next);
    toast({ title, tone: 'success' });
    await client.invalidateQueries({ queryKey: PEOPLE_KEY });
  };
  const upload = useMutation({
    mutationFn: (file: File) => uploadPersonPhoto(personId, file),
    onSuccess: (next) => done(next, t('saved')),
  });
  const remove = useMutation({
    mutationFn: () => expectStatus(api.people.removePersonPhoto({ params: { id: personId } }), 200),
    onSuccess: (saved) => done(saved.photoUrl, t('removed')),
  });
  const failed = upload.error ?? remove.error;

  return (
    <PhotoPicker
      name={name}
      personKey={personId}
      src={photoAddress(current)}
      pending={upload.isPending || remove.isPending}
      hint={t('hint')}
      error={failed ? `${t('failed')}: ${describeError(failed)}` : null}
      onPick={(file) => {
        remove.reset();
        upload.mutate(file);
      }}
      onRemove={() => {
        upload.reset();
        remove.mutate();
      }}
    />
  );
}

/** The photo for someone being added: kept here and sent once they exist. */
export function NewPersonPhoto({
  name,
  file,
  onChange,
}: {
  readonly name: string;
  readonly file: File | null;
  readonly onChange: (file: File | null) => void;
}) {
  const t = useTranslations('team.profile.photo');
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return (
    <PhotoPicker
      name={name}
      personKey={name}
      src={preview}
      pending={false}
      hint={t('hintNew')}
      onPick={onChange}
      onRemove={() => onChange(null)}
    />
  );
}
