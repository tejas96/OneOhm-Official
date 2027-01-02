import type { KnowledgeFile } from '@oneohm/api-contracts';
import { MAX_KNOWLEDGE_BYTES } from '@oneohm/domain';
import { describe, expect, it, vi } from 'vitest';
import { ApiError, networkError } from '@/lib/api/api-error';
import { createUploads, type SendFile } from './uploads-store';

const file = (name: string, size = 10, type = 'application/pdf') =>
  Object.defineProperty(new File(['x'], name, { type }), 'size', { value: size });
const record = (name: string) =>
  ({
    id: name,
    name,
    contentType: name.endsWith('.png') ? 'image/png' : 'application/pdf',
  }) as KnowledgeFile;
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const FILES = { kind: 'file' } as const;

describe('uploads of a guide', () => {
  it('puts a finished file in its place and takes it off the list', async () => {
    const onDone = vi.fn();
    const uploads = createUploads({ send: async (one) => record(one.name), onDone });
    uploads.add([file('a.pdf')], FILES);
    expect(uploads.get()).toHaveLength(1);
    await settle();
    expect(onDone).toHaveBeenCalledWith(FILES, record('a.pdf'));
    expect(uploads.get()).toEqual([]);
  });

  it('keeps a failed upload, and can retry it', async () => {
    const send = vi.fn<SendFile>().mockRejectedValueOnce(networkError());
    send.mockResolvedValueOnce(record('a.pdf'));
    const onDone = vi.fn();
    const uploads = createUploads({ send, onDone });
    uploads.add([file('a.pdf')], FILES);
    await settle();
    const [failed] = uploads.get();
    expect(failed).toMatchObject({ retryable: true });
    expect(failed?.error).toBeTruthy();
    uploads.retry(failed?.key ?? '');
    await settle();
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(uploads.get()).toEqual([]);
  });

  it('offers no retry for a file the server refused', async () => {
    const send = vi.fn<SendFile>().mockRejectedValue(new ApiError(422, 'No.', 'invalid', {}));
    const uploads = createUploads({ send, onDone: vi.fn() });
    uploads.add([file('a.exe')], FILES);
    await settle();
    expect(uploads.get()[0]).toMatchObject({ error: 'No.', retryable: false });
  });

  it('never sends a file over 100 MB, or an empty one', async () => {
    const send = vi.fn<SendFile>();
    const uploads = createUploads({ send, onDone: vi.fn() });
    uploads.add([file('big.mp4', MAX_KNOWLEDGE_BYTES + 1), file('none.pdf', 0)], FILES);
    await settle();
    expect(send).not.toHaveBeenCalled();
    expect(uploads.get().map((item) => [item.problem, item.retryable])).toEqual([
      ['tooBig', false],
      ['empty', false],
    ]);
  });

  it('takes only pictures for a step, and only videos for the top', async () => {
    const send = vi.fn<SendFile>();
    const uploads = createUploads({ send, onDone: vi.fn() });
    uploads.add([file('a.pdf')], { kind: 'picture', stepId: 's1' });
    uploads.add([file('a.heic', 10, 'image/heic')], { kind: 'picture', stepId: 's2' });
    uploads.add([file('a.pdf')], { kind: 'video' });
    await settle();
    expect(send).not.toHaveBeenCalled();
    expect(uploads.get().map((item) => item.problem)).toEqual([
      'notPicture',
      'notPicture',
      'notVideo',
    ]);
  });

  it('does not put a file in a step when its insides are not a picture', async () => {
    const onDone = vi.fn();
    const uploads = createUploads({ send: async () => record('really.pdf'), onDone });
    uploads.add([file('fake.png', 10, 'image/png')], { kind: 'picture', stepId: 's1' });
    await settle();
    expect(onDone).not.toHaveBeenCalled();
    expect(uploads.get()[0]?.problem).toBe('notPicture');
  });

  it('sends two at a time, the rest wait', async () => {
    const gates: (() => void)[] = [];
    const send = vi.fn<SendFile>(
      (one) => new Promise((resolve) => gates.push(() => resolve(record(one.name)))),
    );
    const uploads = createUploads({ send, onDone: vi.fn() });
    uploads.add([file('1.pdf'), file('2.pdf'), file('3.pdf')], FILES);
    await settle();
    expect(send).toHaveBeenCalledTimes(2);
    gates[0]?.();
    await settle();
    expect(send).toHaveBeenCalledTimes(3);
  });

  it('stops a cancelled upload, and it never lands in the guide', async () => {
    const onDone = vi.fn();
    let signal: AbortSignal | undefined;
    let finish = () => {};
    const uploads = createUploads({
      send: (one, options) => {
        signal = options.signal;
        return new Promise((resolve) => {
          finish = () => resolve(record(one.name));
        });
      },
      onDone,
    });
    uploads.add([file('a.pdf')], FILES);
    await settle();
    uploads.cancel(uploads.get()[0]?.key ?? '');
    expect(signal?.aborted).toBe(true);
    finish();
    await settle();
    expect(onDone).not.toHaveBeenCalled();
    expect(uploads.get()).toEqual([]);
  });

  it('sends nothing more when the page closes, also not the ones that wait', async () => {
    const send = vi.fn<SendFile>(() => new Promise(() => {}));
    const uploads = createUploads({ send, onDone: vi.fn() });
    uploads.add([file('1.pdf'), file('2.pdf'), file('3.pdf'), file('4.pdf')], FILES);
    await settle();
    uploads.stop();
    await settle();
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls.every(([, { signal }]) => signal.aborted)).toBe(true);
    expect(uploads.get()).toEqual([]);
  });

  it('starts one file again instead of sending it twice', async () => {
    const send = vi.fn<SendFile>().mockRejectedValueOnce(networkError());
    send.mockReturnValue(new Promise(() => {}));
    const uploads = createUploads({ send, onDone: vi.fn() });
    uploads.only(file('a.pdf'), FILES);
    await settle();
    uploads.only(file('a.pdf'), FILES);
    await settle();
    expect(uploads.get()).toHaveLength(1);
    expect(uploads.get()[0]?.error).toBeNull();
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('lets the server look at a file the computer does not know', async () => {
    const send = vi.fn<SendFile>(
      async () => ({ id: 'v', contentType: 'video/quicktime' }) as KnowledgeFile,
    );
    const onDone = vi.fn();
    const uploads = createUploads({ send, onDone });
    uploads.add([file('clip.mov', 10, '')], { kind: 'video' });
    await settle();
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('a new picture for a step takes the place of the one still uploading', async () => {
    const onDone = vi.fn();
    const gates: (() => void)[] = [];
    const uploads = createUploads({
      send: (one) => new Promise((resolve) => gates.push(() => resolve(record(one.name)))),
      onDone,
    });
    const target = { kind: 'picture', stepId: 's1' } as const;
    uploads.add([file('old.png', 10, 'image/png')], target);
    await settle();
    uploads.add([file('new.png', 10, 'image/png')], target);
    await settle();
    for (const gate of gates) gate();
    await settle();
    expect(onDone.mock.calls).toEqual([[target, record('new.png')]]);
  });
});
