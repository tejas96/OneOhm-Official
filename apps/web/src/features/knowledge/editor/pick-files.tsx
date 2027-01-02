'use client';

import { Button, cn } from '@oneohm/design-system/web';
import { KNOWLEDGE_FILE_TYPES, KNOWLEDGE_PICTURE_TYPES, VIDEO_FILE_TYPES } from '@oneohm/domain';
import { FileUp } from 'lucide-react';
import { type ComponentProps, type DragEvent, type ReactNode, useRef, useState } from 'react';

/** What the file window offers. Windows does not know every type by name, so endings too. */
export const ACCEPT = {
  file: [...KNOWLEDGE_FILE_TYPES, '.docx', '.xlsx', '.pptx', '.mov'].join(','),
  picture: KNOWLEDGE_PICTURE_TYPES.join(','),
  video: [...VIDEO_FILE_TYPES, '.mov'].join(','),
} as const;

interface PickProps {
  readonly accept: string;
  readonly multiple?: boolean;
  readonly onFiles: (files: File[]) => void;
}

function usePicker({ accept, multiple = false, onFiles }: PickProps) {
  const ref = useRef<HTMLInputElement>(null);
  const input = (
    <input
      ref={ref}
      type="file"
      accept={accept}
      multiple={multiple}
      className="sr-only"
      tabIndex={-1}
      aria-hidden
      onChange={(event) => {
        const files = [...(event.target.files ?? [])];
        // Picking the same file again must count as a new pick.
        event.target.value = '';
        if (files.length > 0) onFiles(files);
      }}
    />
  );
  return { input, open: () => ref.current?.click() };
}

/** A button that opens the file window. */
export function PickButton({
  accept,
  multiple = false,
  onFiles,
  ...button
}: PickProps & Omit<ComponentProps<typeof Button>, 'onClick'>) {
  const picker = usePicker({ accept, multiple, onFiles });
  return (
    <>
      {picker.input}
      <Button size="sm" {...button} onClick={picker.open} />
    </>
  );
}

/** A dashed box: drop files on it, or press it to browse. */
export function DropBox({
  accept,
  multiple = false,
  onFiles,
  title,
  hint,
}: PickProps & { readonly title: ReactNode; readonly hint: ReactNode }) {
  const picker = usePicker({ accept, multiple, onFiles });
  const [over, setOver] = useState(false);
  const drop = (event: DragEvent) => {
    event.preventDefault();
    setOver(false);
    const files = [...event.dataTransfer.files];
    if (files.length > 0) onFiles(files);
  };
  return (
    <>
      {picker.input}
      <button
        type="button"
        onClick={picker.open}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={drop}
        className={cn(
          'flex w-full flex-col items-center gap-1.5 rounded-lg border border-dashed px-4 py-6 text-center transition-colors',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
          over
            ? 'border-accent bg-accent-soft/50'
            : 'border-rule bg-sunken/50 hover:border-ink-faint',
        )}
      >
        <FileUp aria-hidden className="size-5 text-ink-faint" />
        <span className="type-body-sm font-medium text-ink">{title}</span>
        <span className="type-body-sm text-ink-faint">{hint}</span>
      </button>
    </>
  );
}
