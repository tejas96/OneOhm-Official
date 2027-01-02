import { safeFileName } from '@oneohm/domain';

/** One plain byte range ("bytes=0-1023", "bytes=500-", "bytes=-500"); anything else is ignored. */
export function byteRange(header: string | undefined): string | undefined {
  return header && /^bytes=(\d+-\d*|-\d+)$/.test(header.trim()) ? header.trim() : undefined;
}

/** Shows or saves a file under its own name, whatever the language it is written in. */
export function contentDisposition(kind: 'inline' | 'attachment', name: string): string {
  return `${kind}; filename="${safeFileName(name)}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}
