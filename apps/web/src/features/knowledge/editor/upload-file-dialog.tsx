'use client';

import { Button, Dialog, Field, Input, Select, useToast } from '@oneohm/design-system/web';
import { KNOWLEDGE_DEPARTMENTS, type KnowledgeDepartment } from '@oneohm/domain';
import { useQueryClient } from '@tanstack/react-query';
import { Upload as UploadIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type FormEvent, useEffect, useId, useState, useSyncExternalStore } from 'react';
import { UnsavedMark } from '@/components/unsaved-guard';
import { uploadKnowledgeFile } from '@/lib/api/upload';
import { leaveSafely } from '@/lib/forms/leave-page';
import { knowledgeKeys } from '../use-knowledge';
import { AudiencePicker } from './audience-picker';
import type { GuideDraft } from './guide-draft';
import { ACCEPT, DropBox } from './pick-files';
import { UploadRow } from './upload-row';
import { createUploads, hasFailed } from './uploads-store';
import { videoLength } from './video-length';

/** A paper or video that belongs to a department but to no guide. */
export function UploadFile({ department }: { readonly department?: KnowledgeDepartment }) {
  const t = useTranslations('knowledge');
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button leadingIcon={<UploadIcon aria-hidden />} onClick={() => setOpen(true)}>
        {t('home.uploadFile')}
      </Button>
      {open && <UploadDialog start={department ?? null} onClose={() => setOpen(false)} />}
    </>
  );
}

interface FileDetails extends Pick<GuideDraft, 'audience' | 'roleKeys'> {
  readonly name: string;
  readonly department: KnowledgeDepartment | null;
}

function UploadDialog({
  start,
  onClose,
}: {
  readonly start: KnowledgeDepartment | null;
  readonly onClose: () => void;
}) {
  const t = useTranslations('knowledge.editor.uploadFile');
  const files = useTranslations('knowledge.editor.files');
  const departments = useTranslations('knowledge.departments');
  const formId = useId();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [tried, setTried] = useState(false);
  const [details, setDetails] = useState<FileDetails>({
    name: '',
    department: start,
    audience: 'everyone',
    roleKeys: [],
  });
  const set = (patch: Partial<FileDetails>) => setDetails((now) => ({ ...now, ...patch }));
  const upload = useOneUpload(details, async (name) => {
    toast({ title: t('done'), description: name, tone: 'success' });
    onClose();
    await queryClient.invalidateQueries({ queryKey: knowledgeKeys.all });
  });
  const missing = {
    file: tried && !file ? t('pickFile') : undefined,
    department: tried && !details.department ? t('pickDepartment') : undefined,
    roles:
      tried && details.audience === 'roles' && details.roleKeys.length === 0
        ? t('pickRoles')
        : undefined,
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    const roles = details.audience === 'everyone' || details.roleKeys.length > 0;
    if (file && details.department && roles) upload.store.only(file, { kind: 'file' });
  };
  const sending = upload.current !== undefined && !hasFailed(upload.current);
  return (
    <Dialog
      open
      // Escape or a press beside the window must not throw away a long upload.
      onOpenChange={(open) => !open && leaveSafely(onClose)}
      title={t('title')}
      description={t('body')}
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button type="submit" form={formId} variant="primary" pending={sending}>
            {t('send')}
          </Button>
        </>
      }
    >
      <UnsavedMark dirty={sending} />
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-5">
        {upload.current ? (
          <UploadRow upload={upload.current} uploads={upload.store} />
        ) : (
          <div className="flex flex-col gap-2">
            <DropBox
              accept={ACCEPT.file}
              onFiles={([picked]) => {
                if (!picked) return;
                setFile(picked);
                set({ name: picked.name });
              }}
              title={file ? file.name : t('drop')}
              hint={file ? t('another') : files('hint')}
            />
            {missing.file && (
              <p role="alert" className="type-body-sm text-overdue">
                {missing.file}
              </p>
            )}
          </div>
        )}
        <fieldset disabled={sending} className="flex flex-col gap-5">
          <Field label={t('name')} hint={t('nameHint')}>
            <Input
              value={details.name}
              maxLength={150}
              onChange={(event) => set({ name: event.target.value })}
            />
          </Field>
          <Field label={t('department')} error={missing.department} required>
            <Select
              value={details.department ?? undefined}
              onValueChange={(department) => set({ department })}
              placeholder={t('pickDepartment')}
              options={KNOWLEDGE_DEPARTMENTS.map((value) => ({
                value,
                label: departments(`${value}.name`),
              }))}
            />
          </Field>
          <AudiencePicker value={details} error={missing.roles} onChange={set} />
        </fieldset>
      </form>
    </Dialog>
  );
}

/** One upload with the details of the moment it is sent. Closing the window stops it. */
function useOneUpload(details: FileDetails, onDone: (name: string) => Promise<void>) {
  const [latest] = useState<{ details: FileDetails; onDone: typeof onDone }>(() => ({
    details,
    onDone,
  }));
  latest.details = details;
  latest.onDone = onDone;
  const [store] = useState(() =>
    createUploads({
      send: async (file, { signal, onProgress }) => {
        const { name, department, audience, roleKeys } = latest.details;
        return uploadKnowledgeFile(
          file,
          {
            name: name.trim() || file.name,
            department: department ?? undefined,
            standalone: true,
            roleKeys: audience === 'roles' ? roleKeys : [],
            durationSeconds: await videoLength(file),
          },
          onProgress,
          signal,
        );
      },
      onDone: (_, file) => void latest.onDone(file.name),
    }),
  );
  useEffect(() => () => store.stop(), [store]);
  const uploads = useSyncExternalStore(store.subscribe, store.get, store.get);
  return { store, current: uploads[0] };
}
