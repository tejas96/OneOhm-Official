import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { fetchPaper, fileUrl, inParallel } from './papers-fetch.js';

const HOST = 'https://bucket.fly.storage.tigris.dev';
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(60, 1)]);
const cache = () => mkdtempSync(join(tmpdir(), 'legacy-papers-'));
const answers = (...list: (Response | Error)[]) => {
  const asked: string[] = [];
  const get = async (url: string | URL | Request) => {
    asked.push(String(url));
    const next = list.length > 1 ? list.shift() : list[0];
    if (next instanceof Error) throw next;
    return (next as Response).clone();
  };
  return { get: get as typeof fetch, asked };
};
const paper = { id: 'd1', url: `${HOST}/document/a.jpg`, size: null };
const quick = { wait: async () => undefined };

describe('the address of an old file', () => {
  it('encodes spaces and other letters, and reads a key without a host', () => {
    expect(fileUrl(`${HOST}/document/pan card.jpg`, HOST)).toBe(`${HOST}/document/pan%20card.jpg`);
    expect(fileUrl(`${HOST}/document/pan%20card.jpg`, HOST)).toBe(
      `${HOST}/document/pan%20card.jpg`,
    );
    expect(fileUrl(`${HOST}/document/bill #2.jpg`, HOST)).toBe(`${HOST}/document/bill%20%232.jpg`);
    expect(fileUrl('document/x.pdf', HOST)).toBe(`${HOST}/document/x.pdf`);
  });

  it('refuses any other place', () => {
    expect(() => fileUrl('https://example.com/a.jpg', HOST)).toThrow(/not the old file storage/);
    expect(() => fileUrl('http://bucket.fly.storage.tigris.dev/a.jpg', HOST)).toThrow();
  });
});

describe('fetching an old file', () => {
  it('saves it with its real type, size and fingerprint', async () => {
    const dir = cache();
    const { get } = answers(new Response(JPEG));
    const got = await fetchPaper(
      { ...paper, size: JPEG.length },
      { dir, base: HOST, get, ...quick },
    );
    expect(got).toMatchObject({ ok: true, contentType: 'image/jpeg', size: JPEG.length });
    expect(readFileSync(join(dir, 'd1')).equals(JPEG)).toBe(true);
  });

  it('does not ask again for a file it already has, and asks again when the saved one is damaged', async () => {
    const dir = cache();
    const { get, asked } = answers(new Response(JPEG));
    const options = { dir, base: HOST, get, ...quick };
    const first = await fetchPaper(paper, options);
    expect(await fetchPaper(paper, options)).toEqual(first);
    expect(asked).toHaveLength(1);
    const { writeFileSync } = await import('node:fs');
    writeFileSync(join(dir, 'd1'), 'cut off');
    expect(await fetchPaper(paper, options)).toEqual(first);
    expect(asked).toHaveLength(2);
  });

  it('tries again after a network error or a busy answer', async () => {
    const { get, asked } = answers(
      new Error('reset'),
      new Response('', { status: 503 }),
      new Response(JPEG),
    );
    expect(await fetchPaper(paper, { dir: cache(), base: HOST, get, ...quick })).toMatchObject({
      ok: true,
    });
    expect(asked).toHaveLength(3);
  });

  it('says "gone" for a file the old storage does not have, and "unreachable" when it gives up', async () => {
    const gone = answers(new Response('', { status: 404 }));
    expect(
      await fetchPaper(paper, { dir: cache(), base: HOST, get: gone.get, ...quick }),
    ).toMatchObject({ ok: false, broken: true, reason: 'gone from the old storage' });
    const down = answers(new Error('no network'));
    expect(
      await fetchPaper(paper, { dir: cache(), base: HOST, get: down.get, ...quick }),
    ).toMatchObject({ ok: false, broken: false });
  });

  it('refuses an empty file, a web page saved as a photo, and a size other than the old record', async () => {
    const run = (body: string | Buffer<ArrayBuffer>, size: number | null = null) =>
      fetchPaper(
        { ...paper, size },
        { dir: cache(), base: HOST, get: answers(new Response(body)).get, ...quick },
      );
    expect(await run('')).toMatchObject({ ok: false, broken: true, reason: 'empty file' });
    expect(await run('<html>error</html>')).toMatchObject({ ok: false, broken: true });
    expect(await run(JPEG, 999)).toMatchObject({ ok: false, broken: false });
  });

  it('never calls an old file broken when only the answer was wrong', async () => {
    const run = (body: string) =>
      fetchPaper(
        { ...paper, size: 800_000 },
        { dir: cache(), base: HOST, get: answers(new Response(body)).get, ...quick },
      );
    expect(await run('')).toMatchObject({ ok: false, broken: false });
    expect(await run('<html>busy</html>')).toMatchObject({ ok: false, broken: false });
  });
});

describe('work side by side', () => {
  it('starts nothing new after a failure, and ends only when all running work has ended', async () => {
    let started = 0;
    let running = 0;
    const work = async (item: number) => {
      started += 1;
      running += 1;
      await new Promise((done) => setTimeout(done, item === 2 ? 1 : 10));
      running -= 1;
      if (item === 2) throw new Error('no space');
    };
    const items = Array.from({ length: 50 }, (_, n) => n);
    await expect(inParallel(items, 4, work)).rejects.toThrow('no space');
    expect(running).toBe(0);
    expect(started).toBeLessThan(9);
  });
});
