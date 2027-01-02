'use client';

import type { KnowledgeFile } from '@oneohm/api-contracts';
import { Card, GroupError, IconButton } from '@oneohm/design-system/web';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { GuideVideo } from '../guide-video';
import { FileTag, useFileMeta } from '../rows';
import { ACCEPT, DropBox } from './pick-files';
import { UploadRow } from './upload-row';
import type { GuideEditor } from './use-guide-editor';

interface FilesProps {
  readonly editor: GuideEditor;
  readonly errors: Readonly<Record<string, string>>;
}

/** The video people see at the top of the guide. */
export function VideoEditor({ editor, errors }: FilesProps) {
  const t = useTranslations('knowledge.editor.video');
  const { store, state, uploads, pending, addFiles } = editor;
  const upload = pending.find(({ target }) => target.kind === 'video');
  const video = state.draft.video;
  return (
    <Card className="flex flex-col gap-3 p-5">
      <h2 className="type-title-md text-ink">{t('title')}</h2>
      <GroupError message={errors.videoFileId} value={video?.id} />
      {video && !upload && (
        <>
          <GuideVideo key={video.id} video={video} />
          <AttachedFile
            file={video}
            onRemove={() => store.edit((draft) => ({ ...draft, video: null }))}
          />
        </>
      )}
      {upload && <UploadRow upload={upload} uploads={uploads} />}
      {!video && !upload && (
        <DropBox
          accept={ACCEPT.video}
          onFiles={(files) => addFiles(files, { kind: 'video' })}
          title={t('drop')}
          hint={t('hint')}
        />
      )}
    </Card>
  );
}

/** Papers and pictures that go with the guide. */
export function FilesEditor({ editor, errors }: FilesProps) {
  const t = useTranslations('knowledge.editor.files');
  const { store, state, uploads, pending, addFiles } = editor;
  const files = state.draft.files;
  return (
    <Card className="flex flex-col gap-3 p-5">
      <h2 className="type-title-md text-ink">{t('title')}</h2>
      <GroupError message={errors.fileIds} value={files} />
      <DropBox
        multiple
        accept={ACCEPT.file}
        onFiles={(picked) => addFiles(picked, { kind: 'file' })}
        title={t('drop')}
        hint={t('hint')}
      />
      {files.map((file) => (
        <AttachedFile
          key={file.id}
          file={file}
          onRemove={() =>
            store.edit((draft) => ({
              ...draft,
              files: draft.files.filter((item) => item.id !== file.id),
            }))
          }
        />
      ))}
      {pending
        .filter(({ target }) => target.kind === 'file')
        .map((upload) => (
          <UploadRow key={upload.key} upload={upload} uploads={uploads} />
        ))}
    </Card>
  );
}

function AttachedFile({
  file,
  onRemove,
}: {
  readonly file: KnowledgeFile;
  readonly onRemove: () => void;
}) {
  const t = useTranslations('knowledge.editor.files');
  const meta = useFileMeta();
  return (
    <div className="flex items-center gap-3 rounded-lg border border-hairline px-3 py-2.5">
      <FileTag contentType={file.contentType} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="type-body-sm break-words text-ink">{file.name}</span>
        <span className="type-body-sm text-ink-faint">{meta(file)}</span>
      </span>
      <IconButton
        size="sm"
        variant="quiet"
        label={t('remove', { name: file.name })}
        onClick={onRemove}
      >
        <X />
      </IconButton>
    </div>
  );
}
