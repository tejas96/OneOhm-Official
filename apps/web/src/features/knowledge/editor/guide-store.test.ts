import type { GuideDetail } from '@oneohm/api-contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, networkError } from '@/lib/api/api-error';
import { blankStep, draftOf, emptyDraft } from './guide-draft';
import { createGuideStore, type GuideSender } from './guide-store';

const stale = () => new ApiError(409, 'Someone else changed this guide.', 'stale', {});

/** A server that keeps one guide and counts its versions. */
function fakeServer(status: GuideDetail['status'] = 'draft') {
  let guide = { id: 'g1', version: 1, status, files: [], video: null } as unknown as GuideDetail;
  const sender = {
    create: vi.fn(async (body) => {
      guide = { ...guide, ...body };
      return guide;
    }),
    update: vi.fn(async (_id, body) => {
      guide = { ...guide, ...body, version: guide.version + 1 };
      return guide;
    }),
    setStatus: vi.fn(async (_id, change) => {
      guide = { ...guide, status: change.status, version: guide.version + 1 };
      return guide;
    }),
    read: vi.fn(async () => guide),
  } satisfies GuideSender;
  return sender;
}

const saved = (status: GuideDetail['status']) =>
  ({
    id: 'g1',
    version: 4,
    status,
    title: 'Create a lead',
    department: 'sales',
    screen: null,
    summary: 'Add a customer.',
    steps: [blankStep('One'), blankStep('Two')],
    beforeStart: [],
    files: [],
    video: null,
    roleKeys: [],
    pinned: false,
  }) as unknown as GuideDetail;

const title = (words: string) => (draft: ReturnType<typeof emptyDraft>) => ({
  ...draft,
  title: words,
});

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('a draft saves itself', () => {
  it('3 seconds after the last change, and once', async () => {
    const server = fakeServer();
    const store = createGuideStore({ start: emptyDraft(), guide: null, sender: server });
    store.edit(title('C'));
    await vi.advanceTimersByTimeAsync(2000);
    store.edit(title('Create'));
    await vi.advanceTimersByTimeAsync(2900);
    expect(server.create).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(200);
    expect(server.create).toHaveBeenCalledTimes(1);
    expect(server.create.mock.calls[0]?.[0].title).toBe('Create');
    expect(store.get()).toMatchObject({ id: 'g1', dirty: false });
  });

  it('never makes two guides when a change comes during the first save', async () => {
    const server = fakeServer();
    const make = server.create.getMockImplementation();
    server.create.mockImplementation(async (body) => {
      await new Promise((resolve) => setTimeout(resolve, 500));
      if (!make) throw new Error('no server');
      return make(body);
    });
    const store = createGuideStore({ start: emptyDraft(), guide: null, sender: server });
    store.edit(title('A'));
    const first = store.save();
    await vi.advanceTimersByTimeAsync(0);
    store.edit(title('AB'));
    const second = store.save();
    await vi.advanceTimersByTimeAsync(600);
    await Promise.all([first, second]);
    expect(server.create).toHaveBeenCalledTimes(1);
    expect(server.update).toHaveBeenCalledTimes(1);
    expect(server.update.mock.calls[0]?.[1]).toMatchObject({ title: 'AB', version: 1 });
  });

  it('does not save when a change was taken back', async () => {
    const server = fakeServer();
    const store = createGuideStore({ start: emptyDraft(), guide: null, sender: server });
    store.edit(title('A'));
    store.edit(title(''));
    await vi.advanceTimersByTimeAsync(5000);
    expect(server.create).not.toHaveBeenCalled();
    expect(store.get().dirty).toBe(false);
  });

  it('tries again by itself after the connection was lost', async () => {
    const server = fakeServer();
    server.create.mockRejectedValueOnce(networkError());
    const store = createGuideStore({ start: emptyDraft(), guide: null, sender: server });
    store.edit(title('A'));
    await vi.advanceTimersByTimeAsync(3000);
    expect(store.get()).toMatchObject({ dirty: true, draft: { title: 'A' } });
    expect(store.get().error).toBeTruthy();
    await vi.advanceTimersByTimeAsync(15_000);
    expect(store.get()).toMatchObject({ dirty: false, error: null });
  });

  it('stops when the page is closed', async () => {
    const server = fakeServer();
    const store = createGuideStore({ start: emptyDraft(), guide: null, sender: server });
    store.edit(title('A'));
    store.stop();
    await vi.advanceTimersByTimeAsync(5000);
    expect(server.create).not.toHaveBeenCalled();
  });
});

describe('a published guide', () => {
  it('never saves itself', async () => {
    const server = fakeServer('published');
    const guide = saved('published');
    const store = createGuideStore({ start: draftOf(guide), guide, sender: server });
    store.edit(title('New words'));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(server.update).not.toHaveBeenCalled();
    expect(store.get().dirty).toBe(true);
  });
});

describe('a save answered with stale', () => {
  const open = () => {
    const server = fakeServer();
    const guide = saved('draft');
    server.update.mockRejectedValueOnce(stale());
    server.read.mockResolvedValue({ ...guide, title: 'Their words', version: 9 });
    const store = createGuideStore({ start: draftOf(guide), guide, sender: server });
    store.edit(title('My words'));
    return { server, store };
  };

  it('keeps the typing and stops saving by itself', async () => {
    const { server, store } = open();
    await vi.advanceTimersByTimeAsync(3000);
    store.edit(title('My words, more'));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(server.update).toHaveBeenCalledTimes(1);
    expect(store.get()).toMatchObject({
      stale: true,
      dirty: true,
      draft: { title: 'My words, more' },
    });
  });

  it('can save mine over theirs', async () => {
    const { server, store } = open();
    await store.save();
    await store.keepMine();
    expect(server.update.mock.calls[1]?.[1]).toMatchObject({ title: 'My words', version: 9 });
    expect(store.get()).toMatchObject({ stale: false, dirty: false });
  });

  it('never sends my words by itself into a guide that went live meanwhile', async () => {
    const { server, store } = open();
    server.read.mockResolvedValue({ ...saved('published'), roleKeys: ['accounts'], version: 9 });
    await store.save();
    await store.keepMine();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(server.update).toHaveBeenCalledTimes(1);
    expect(store.get()).toMatchObject({
      stale: false,
      held: 'published',
      status: 'published',
      dirty: true,
      draft: { title: 'My words', audience: 'roles', roleKeys: ['accounts'] },
    });
    await store.save();
    expect(server.update.mock.calls[1]?.[1]).toMatchObject({
      title: 'My words',
      roleKeys: ['accounts'],
      version: 9,
    });
    expect(store.get()).toMatchObject({ held: null, dirty: false });
  });

  it('keeps their limit on who can see it, unless I changed that too', async () => {
    const { server, store } = open();
    server.read.mockResolvedValue({ ...saved('draft'), roleKeys: ['accounts'], version: 9 });
    await store.save();
    await store.keepMine();
    expect(server.update.mock.calls[1]?.[1]).toMatchObject({ roleKeys: ['accounts'] });

    const mine = open();
    mine.server.read.mockResolvedValue({ ...saved('draft'), roleKeys: ['accounts'], version: 9 });
    mine.store.edit((draft) => ({ ...draft, audience: 'roles', roleKeys: ['hr'] }));
    await mine.store.save();
    await mine.store.keepMine();
    expect(mine.server.update.mock.calls[1]?.[1]).toMatchObject({ roleKeys: ['hr'] });
  });

  it('says why when "Save mine" did not work, and can be pressed again', async () => {
    const { server, store } = open();
    await store.save();
    expect(store.get().error).toBeNull();
    server.update.mockRejectedValueOnce(networkError());
    await store.keepMine();
    expect(store.get().error).toBeTruthy();
    expect(store.get().stale).toBe(true);
    await store.keepMine();
    expect(store.get()).toMatchObject({ stale: false, dirty: false, error: null });
  });

  it('can take theirs', async () => {
    const { store } = open();
    await store.save();
    await store.takeTheirs();
    expect(store.get()).toMatchObject({
      stale: false,
      dirty: false,
      version: 9,
      draft: { title: 'Their words' },
    });
  });
});

describe('a save whose answer was lost', () => {
  const lost = () => {
    const server = fakeServer();
    const guide = saved('draft');
    const store = createGuideStore({ start: draftOf(guide), guide, sender: server });
    store.edit(title('My words'));
    let stored = guide;
    // The server keeps the words and their keys in its own order, but the answer never comes.
    server.update.mockImplementationOnce(async (_id, body) => {
      const { fileIds: _, videoFileId: __, ...rest } = body;
      stored = { ...guide, ...Object.fromEntries(Object.entries(rest).reverse()), version: 5 };
      throw networkError();
    });
    server.update.mockRejectedValueOnce(stale());
    server.read.mockImplementation(async () => stored);
    return { server, store };
  };

  it('is not taken for another person, and what was typed since is saved', async () => {
    const { server, store } = lost();
    await store.save();
    store.edit(title('My words, more'));
    await store.save();
    expect(store.get()).toMatchObject({ stale: false, dirty: false });
    expect(server.update.mock.calls[2]?.[1]).toMatchObject({ title: 'My words, more', version: 5 });
  });

  it('still asks when another person really changed it', async () => {
    const { server, store } = lost();
    await store.save();
    server.read.mockResolvedValue({ ...saved('draft'), title: 'Their words', version: 6 });
    await store.save();
    expect(store.get()).toMatchObject({ stale: true, dirty: true, draft: { title: 'My words' } });
  });
});

describe('archiving', () => {
  it('never shows readers unfinished edits first, and keeps the edits', async () => {
    const server = fakeServer('published');
    const guide = saved('published');
    const store = createGuideStore({ start: draftOf(guide), guide, sender: server });
    store.edit(title('Half a sent'));
    await store.setStatus('archived');
    const [archived] = server.setStatus.mock.invocationCallOrder;
    const [sent] = server.update.mock.invocationCallOrder;
    expect(archived).toBeLessThan(sent ?? 0);
    expect(store.get()).toMatchObject({ status: 'archived', dirty: false });
  });
});

describe('publishing', () => {
  it('saves the last words first, then publishes that version', async () => {
    const server = fakeServer();
    const store = createGuideStore({ start: emptyDraft(), guide: null, sender: server });
    store.edit(title('A'));
    const done = await store.setStatus('published');
    expect(server.create).toHaveBeenCalledTimes(1);
    expect(server.setStatus).toHaveBeenCalledWith('g1', { status: 'published', version: 1 });
    expect(done?.status).toBe('published');
  });

  it('does not publish when the save failed', async () => {
    const server = fakeServer();
    server.create.mockRejectedValueOnce(new ApiError(422, 'No.', 'invalid', { title: 'Too long' }));
    const store = createGuideStore({ start: emptyDraft(), guide: null, sender: server });
    store.edit(title('A'));
    expect(await store.setStatus('published')).toBeUndefined();
    expect(server.setStatus).not.toHaveBeenCalled();
    expect(store.get().fieldErrors).toEqual({ title: 'Too long' });
  });

  it('saves an untouched new guide before it changes its status', async () => {
    const server = fakeServer();
    const store = createGuideStore({ start: emptyDraft(), guide: null, sender: server });
    await store.setStatus('published');
    expect(server.create).toHaveBeenCalledTimes(1);
  });
});
