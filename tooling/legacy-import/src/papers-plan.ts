// Old papers + their fetched files → the rows of the new `documents` table. Every paper ends
// in the ledger: moved, skipped with a reason, or failed. No database or network here.
import { randomUUID } from 'node:crypto';
import type { Fetched } from './papers-fetch.js';
import { folderOf, keepOnce, kindOf, paperName } from './papers-map.js';
import type { OldPaper } from './papers-source.js';
import { paperKey } from './papers-store.js';
import type { Ledger } from './shared.js';

export interface PaperRow {
  readonly id: string;
  readonly oldId: string;
  readonly oldTable: OldPaper['table'];
  readonly customerId: string;
  readonly propertyId: string;
  readonly category: string;
  readonly name: string;
  readonly storageKey: string;
  readonly contentType: string;
  readonly sizeBytes: number;
  readonly md5: string;
  readonly sha256: string;
  readonly uploaderId: string | null;
  /** The old upload time: a bill's age counts from here in the new checklists. */
  readonly createdAt: string;
  readonly unsure: boolean;
  readonly label: string;
}

export interface NewIds {
  readonly customers: ReadonlyMap<string, string>;
  readonly properties: ReadonlyMap<string, string>;
  readonly users: ReadonlyMap<string, string>;
}

export function planPapers(
  papers: readonly OldPaper[],
  files: readonly Fetched[],
  ids: NewIds,
  ledger: Ledger,
): PaperRow[] {
  const ready = papers.flatMap((paper, index) => {
    const file = files[index];
    const customerId = ids.customers.get(paper.oldCustomerId);
    const propertyId = ids.properties.get(paper.oldPropertyId);
    if (!customerId || !propertyId) {
      ledger.note(paper.table, paper.id, 'failed', 'its customer or site is not in the new app');
      return [];
    }
    if (!file?.ok) {
      const reason = file?.reason ?? 'not fetched';
      ledger.note(paper.table, paper.id, file?.broken ? 'skipped' : 'failed', reason);
      return [];
    }
    const facts = { ...paper, contentType: file.contentType };
    const { category, unsure } = folderOf(facts);
    return [
      {
        ...paper,
        customerId,
        propertyId,
        category,
        unsure,
        kind: kindOf(paper.label),
        file,
        sha256: file.sha256,
        name: paperName(facts),
      },
    ];
  });
  const { keep, twice } = keepOnce(ready);
  const tableOf = new Map(ready.map((paper) => [paper.id, paper.table]));
  for (const { id, keptAs } of twice)
    ledger.note(
      tableOf.get(id) ?? 'documents',
      id,
      'skipped',
      'the same file is there already',
      keptAs,
    );
  return keep.map((paper) => {
    const row: PaperRow = {
      id: randomUUID(),
      oldId: paper.id,
      oldTable: paper.table,
      customerId: paper.customerId,
      propertyId: paper.propertyId,
      category: paper.category,
      name: paper.name,
      storageKey: paperKey(paper.customerId, paper.id, paper.name),
      contentType: paper.file.contentType,
      sizeBytes: paper.file.size,
      md5: paper.file.md5,
      sha256: paper.sha256,
      uploaderId: ids.users.get(paper.oldUploaderId ?? '') ?? null,
      createdAt: paper.createdAt.toISOString(),
      unsure: paper.unsure,
      label: paper.label,
    };
    ledger.note(paper.table, paper.id, 'moved', paper.category, row.id);
    return row;
  });
}
