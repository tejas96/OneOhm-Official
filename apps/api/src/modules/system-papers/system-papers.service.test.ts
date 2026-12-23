import { setImmediate as tick } from 'node:timers/promises';
import { documents } from '@oneohm/database';
import { readSystemPaperKey, systemPaperKey } from '@oneohm/domain';
import type { SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FiledPaper, PaperScope, WantedPaper } from './system-paper-sources';
import { SystemPapersService } from './system-papers.service';

interface Row {
  id: string;
  storageKey: string;
  replacedAt: Date | null;
}

/** The papers OneOhm wants on file, and the documents it has filed. */
const books = vi.hoisted(() => ({ wanted: [] as WantedPaper[], rows: [] as Row[] }));

vi.mock('./system-paper-sources', () => ({
  wantedPapers: async (_db: unknown, scope: PaperScope) =>
    books.wanted.filter((paper) => !scope.projectId || paper.projectId === scope.projectId),
  filedPapers: async () => {
    const filed = new Map<string, FiledPaper>();
    for (const row of books.rows.filter((entry) => !entry.replacedAt)) {
      const ref = readSystemPaperKey(row.storageKey);
      if (!ref) continue;
      filed.set(`${ref.kind}:${ref.sourceId}`, {
        id: row.id,
        key: row.storageKey,
        removed: false,
        projectId: ref.sourceId,
      });
    }
    return filed;
  },
}));

/** The first value a condition compares with: the storage key or the document id. */
const firstValue = (condition: SQL) => new PgDialect().sqlToQuery(condition).params[0];

const tx = {
  execute: async () => undefined,
  select: () => ({
    from: () => ({
      where: (condition: SQL) => ({
        limit: async () =>
          books.rows.filter((row) => !row.replacedAt && row.storageKey === firstValue(condition)),
      }),
    }),
  }),
  update: () => ({
    set: (values: Partial<Row>) => ({
      where: async (condition: SQL) => {
        for (const row of books.rows)
          if (row.id === firstValue(condition)) Object.assign(row, values);
      },
    }),
  }),
  insert: (table: unknown) => ({
    values: (values: { storageKey: string }) => {
      if (table !== documents) return Promise.resolve();
      const row = {
        id: `doc${books.rows.length}`,
        storageKey: values.storageKey,
        replacedAt: null,
      };
      books.rows.push(row);
      return { returning: async () => [{ id: row.id }] };
    },
  }),
};

/** One quotation of one project; both have the same id here. */
const paper = (id: string, version = 'accepted'): WantedPaper => ({
  kind: 'quotation',
  sourceId: id,
  key: systemPaperKey('quotation', id, version),
  name: `Quotation ${id}.pdf`,
  projectId: id,
  customerId: 'c1',
  propertyId: null,
  leadId: null,
  contractorId: null,
});

/** The service with a printer that notes each print and can act while a paper prints. */
function setup(whilePrinting: Record<string, () => void> = {}) {
  const printed: string[] = [];
  const press = { now: 0, most: 0 };
  const render = async (id: string) => {
    printed.push(id);
    press.now += 1;
    press.most = Math.max(press.most, press.now);
    whilePrinting[id]?.();
    await tick();
    press.now -= 1;
    if (id === 'broken') throw new Error('no such font');
    return { content: Buffer.from('%PDF') };
  };
  const service = new SystemPapersService(
    { transaction: async (run: (t: unknown) => unknown) => run(tx) } as never,
    { put: async () => undefined } as never,
    { render } as never,
    {} as never,
    {} as never,
    {} as never,
  );
  return { service, printed, press };
}

const onFile = () => books.rows.filter((row) => !row.replacedAt).map((row) => row.storageKey);

beforeEach(() => {
  books.wanted = ['p1', 'p2', 'p3', 'p4', 'p5'].map((id) => paper(id));
  books.rows = [];
});

describe('the system paper queue', () => {
  it('files one project next, while a run over everything still has papers to print', async () => {
    const finished: string[] = [];
    let asked: Promise<unknown> = Promise.resolve();
    const { service, printed } = setup({
      p1: () => {
        asked = service.file({ projectId: 'p4' }).then((filed) => finished.push(`p4: ${filed}`));
      },
    });
    const everything = service.file({}).then((filed) => finished.push(`everything: ${filed}`));
    await everything;
    await asked;
    expect(printed).toEqual(['p1', 'p4', 'p2', 'p3', 'p5']);
    expect(finished).toEqual(['p4: 1', 'everything: 4']);
  });

  it('prints one paper at a time and files each paper once, whoever asks', async () => {
    const asked: Promise<number>[] = [];
    const ask = (projectId: string) => asked.push(service.file({ projectId }));
    const { service, printed, press } = setup({
      p1: () => {
        ask('p5');
        ask('p3');
        ask('p5');
      },
      p3: () => ask('p4'),
    });
    await Promise.all([service.file({}), service.file({})]);
    await Promise.all(asked);
    expect(press.most).toBe(1);
    expect(printed).toEqual(['p1', 'p5', 'p3', 'p4', 'p2']);
    expect(onFile().sort()).toEqual(books.wanted.map((entry) => entry.key).sort());
  });

  it('keeps one copy, the newest, of a paper that changes during the run', async () => {
    books.rows = [{ id: 'old', storageKey: paper('p3', 'v0').key, replacedAt: null }];
    books.wanted = [paper('p1'), paper('p2'), paper('p3', 'v1')];
    let asked: Promise<number> = Promise.resolve(0);
    const { service, printed } = setup({
      p1: () => {
        books.wanted = [paper('p1'), paper('p2'), paper('p3', 'v2')];
        asked = service.file({ projectId: 'p3' });
      },
    });
    await service.file({});
    expect(await asked).toBe(1);
    expect(printed).toEqual(['p1', 'p3', 'p2']);
    expect(onFile().sort()).toEqual([paper('p1').key, paper('p2').key, paper('p3', 'v2').key]);
    expect(books.rows.find((row) => row.id === 'old')?.replacedAt).toBeInstanceOf(Date);
  });

  it('goes on after a paper that fails to print, and tries it once in a run', async () => {
    books.wanted = [paper('broken'), paper('p1'), paper('p2'), paper('p3')];
    const { service, printed } = setup({ p1: () => void service.file({ projectId: 'p3' }) });
    expect(await service.file({})).toBe(2);
    expect(printed).toEqual(['broken', 'p1', 'p3', 'p2']);
  });

  it('serves a request that comes while the last paper of the run prints', async () => {
    books.wanted = [paper('p1')];
    let asked: Promise<number> = Promise.resolve(0);
    const { service } = setup({
      p1: () => {
        books.wanted.push(paper('p2'));
        asked = service.file({ projectId: 'p2' });
      },
    });
    await service.file({});
    expect(await asked).toBe(1);
    expect(onFile()).toEqual([paper('p1').key, paper('p2').key]);
  });
});
