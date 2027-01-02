import { afterEach, describe, expect, it, vi } from 'vitest';
import { uploadKnowledgeFile } from './upload';

afterEach(() => void vi.unstubAllGlobals());

describe('an upload that was cancelled before it began', () => {
  it('sends nothing', async () => {
    const request = vi.fn();
    vi.stubGlobal('XMLHttpRequest', request);
    vi.stubGlobal('document', { cookie: '' });
    const file = new File(['x'], 'a.mp4', { type: 'video/mp4' });
    await expect(
      uploadKnowledgeFile(file, {}, undefined, AbortSignal.abort()),
    ).rejects.toMatchObject({ status: 0 });
    expect(request).not.toHaveBeenCalled();
  });
});
