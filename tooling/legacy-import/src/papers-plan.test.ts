import { describe, expect, it } from 'vitest';
import type { Fetched } from './papers-fetch.js';
import { planPapers } from './papers-plan.js';
import type { OldPaper } from './papers-source.js';
import { Ledger } from './shared.js';

const old = (over: Partial<OldPaper> = {}): OldPaper => ({
  id: 'd1',
  table: 'documents',
  url: 'document/a.jpg',
  fileName: 'IMG_1.jpg',
  size: 10,
  label: 'pan_card',
  loanPaper: false,
  wantsLoan: false,
  oldCustomerId: 'old-c',
  oldPropertyId: 'old-s',
  createdAt: new Date('2026-04-02T10:00:00Z'),
  oldUploaderId: 'old-u',
  ...over,
});
const file = (sha256 = 'a'): Fetched => ({
  ok: true,
  contentType: 'image/jpeg',
  size: 10,
  sha256,
  md5: 'm',
});
const maps = {
  customers: new Map([['old-c', 'new-c']]),
  properties: new Map([['old-s', 'new-s']]),
  users: new Map([['old-u', 'new-u']]),
};
const run = (papers: OldPaper[], files: Fetched[]) => {
  const ledger = new Ledger('papers', { documents: papers.length });
  return { rows: planPapers(papers, files, maps, ledger), ledger };
};

describe('an old paper as a row of the new app', () => {
  it('sits on the new customer and site, with its old date and uploader', () => {
    const { rows } = run([old()], [file()]);
    expect(rows).toEqual([
      expect.objectContaining({
        customerId: 'new-c',
        propertyId: 'new-s',
        category: 'customer_kyc',
        name: 'PAN card - IMG_1.jpg',
        contentType: 'image/jpeg',
        sizeBytes: 10,
        uploaderId: 'new-u',
        createdAt: '2026-04-02T10:00:00.000Z',
        unsure: false,
      }),
    ]);
    expect(rows[0]?.storageKey).toMatch(/^customers\/new-c\/[0-9a-f-]{36}\/PAN-card-IMG_1\.jpg$/);
  });

  it('keeps a paper whose uploader is not in the new app', () => {
    expect(run([old({ oldUploaderId: 'left' })], [file()]).rows[0]?.uploaderId).toBeNull();
    expect(run([old({ oldUploaderId: null })], [file()]).rows[0]?.uploaderId).toBeNull();
  });

  it('counts a paper with no customer or site in the new app as failed, never drops it', () => {
    const { rows, ledger } = run([old({ oldPropertyId: 'unknown' })], [file()]);
    expect(rows).toEqual([]);
    expect(ledger.ids('documents', 'failed')).toEqual(new Set(['d1']));
  });

  it('skips a broken old file with its reason, and fails one that only did not come', () => {
    const { rows, ledger } = run(
      [old(), old({ id: 'd2' })],
      [
        { ok: false, broken: true, reason: 'empty file' },
        { ok: false, broken: false, reason: 'no answer' },
      ],
    );
    expect(rows).toEqual([]);
    expect(ledger.ids('documents', 'skipped')).toEqual(new Set(['d1']));
    expect(ledger.ids('documents', 'failed')).toEqual(new Set(['d2']));
  });

  it('takes the same file once and accounts for the other', () => {
    const { rows, ledger } = run([old(), old({ id: 'd2' })], [file(), file()]);
    expect(rows.map((r) => r.oldId)).toEqual(['d1']);
    expect(ledger.ids('documents', 'moved')).toEqual(new Set(['d1']));
    expect(ledger.ids('documents', 'skipped')).toEqual(new Set(['d2']));
  });
});
