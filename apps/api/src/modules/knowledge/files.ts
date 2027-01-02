import { randomUUID } from 'node:crypto';
import {
  type KnowledgeFile,
  type KnowledgeFilesQuery,
  knowledgeFileFieldsSchema,
  type ListedFile,
} from '@oneohm/api-contracts';
import { knowledgeFiles, knowledgeGuides, users } from '@oneohm/database';
import { KNOWLEDGE_FILE_TYPES, MAX_KNOWLEDGE_BYTES } from '@oneohm/domain';
import { and, asc, desc, eq, isNull, like, notLike, or, type SQL, sql } from 'drizzle-orm';
import { recordAudit } from '../../common/audit';
import type { Actor } from '../../common/auth/actor';
import { conflict, invalid, notFound } from '../../common/http/errors';
import { plainIssue } from '../../common/http/zod-words';
import { searchWords } from '../../common/paging';
import { matchWords } from '../../common/search-match';
import type { Database } from '../../config/core.module';
import type { ObjectStorageService, StoredObject } from '../documents/object-storage.service';
import { checkFile, type IncomingFile } from '../documents/upload-file';
import { canOpenFile, departmentsOfFile, guideLists, guideShows, mayFind } from './file-access';
import { FILE_COLUMNS, fileOf } from './file-row';
import { assertStaff, assertWriter, readableGuides } from './guide-access';
import { checkStaffRoles } from './guide-check';

/** The most files one list shows; search finds the rest. */
const LISTED_MAX = 300;

/** Checks and stores one file, and records it. */
export async function addFile(
  db: Database,
  storage: ObjectStorageService,
  actor: Actor,
  file: IncomingFile | undefined,
  raw: unknown,
): Promise<KnowledgeFile> {
  assertWriter(actor);
  const parsed = knowledgeFileFieldsSchema.safeParse(raw ?? {});
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw invalid(
      'Check the details of the file.',
      issue ? { [issue.path.join('.') || 'file']: plainIssue(issue) } : undefined,
    );
  }
  const fields = parsed.data;
  await checkStaffRoles(db, fields.roleKeys);
  const checked = checkFile(file, KNOWLEDGE_FILE_TYPES, fields.name, () => MAX_KNOWLEDGE_BYTES);
  const storageKey = `knowledge/${randomUUID()}/${checked.keyName}`;
  await storage.put(storageKey, checked.buffer, checked.contentType);
  try {
    const id = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(knowledgeFiles)
        .values({
          storageKey,
          name: checked.name,
          contentType: checked.contentType,
          sizeBytes: checked.buffer.length,
          durationSeconds: fields.durationSeconds ?? null,
          standalone: fields.standalone,
          department: fields.department ?? null,
          roleKeys: fields.roleKeys,
          uploadedByUserId: actor.userId,
        })
        .returning({ id: knowledgeFiles.id });
      if (!row) throw new Error('File insert returned nothing.');
      await recordAudit(tx, actor.userId, 'knowledge.file_added', 'knowledge_file', row.id, {
        name: checked.name,
      });
      return row.id;
    });
    return await readFile(db, id);
  } catch (error) {
    await storage.remove(storageKey).catch(() => undefined);
    throw error;
  }
}

async function readFile(db: Database, id: string): Promise<KnowledgeFile> {
  const [row] = await db
    .select(FILE_COLUMNS)
    .from(knowledgeFiles)
    .leftJoin(users, eq(users.id, knowledgeFiles.uploadedByUserId))
    .where(eq(knowledgeFiles.id, id));
  if (!row) throw notFound('That file');
  return fileOf(row);
}

/**
 * Files people can look for: added on their own, or listed by a guide the person may read.
 * One file asked for by its id is given to everyone who may open it.
 */
export async function listFiles(
  db: Database,
  actor: Actor,
  query: KnowledgeFilesQuery,
): Promise<ListedFile[]> {
  assertStaff(actor);
  const inGuides = (extra?: SQL) => sql`EXISTS (
    SELECT 1 FROM ${knowledgeGuides} WHERE ${and(readableGuides(actor), guideLists, extra)}
  )`;
  const rows = await db
    .select({
      ...FILE_COLUMNS,
      usedIn: sql<{ id: string; title: string }[]>`coalesce((
        SELECT json_agg(json_build_object('id', ${knowledgeGuides.id}, 'title', ${knowledgeGuides.title})
          ORDER BY ${knowledgeGuides.title})
        FROM ${knowledgeGuides} WHERE ${and(readableGuides(actor), guideLists)}
      ), '[]'::json)`,
    })
    .from(knowledgeFiles)
    .leftJoin(users, eq(users.id, knowledgeFiles.uploadedByUserId))
    .where(
      and(
        isNull(knowledgeFiles.archivedAt),
        query.id
          ? and(eq(knowledgeFiles.id, query.id), canOpenFile(actor))
          : or(mayFind(actor), inGuides()),
        query.department
          ? sql`${query.department} IN (SELECT d."place" FROM ${departmentsOfFile(actor)} d)`
          : undefined,
        query.screen ? inGuides(eq(knowledgeGuides.screen, query.screen)) : undefined,
        query.kind === 'video' ? like(knowledgeFiles.contentType, 'video/%') : undefined,
        query.kind === 'file' ? notLike(knowledgeFiles.contentType, 'video/%') : undefined,
        matchWords(searchWords(query.q), { text: [knowledgeFiles.name] }),
      ),
    )
    .orderBy(desc(knowledgeFiles.createdAt), asc(knowledgeFiles.id))
    .limit(LISTED_MAX);
  return rows.map((row) => ({ ...fileOf(row), usedIn: row.usedIn }));
}

/** The stored bytes, or one range of them, for someone who may open the file. */
export async function openFile(
  db: Database,
  storage: ObjectStorageService,
  actor: Actor,
  id: string,
  range: string | undefined,
): Promise<StoredObject & { readonly name: string; readonly type: string }> {
  assertStaff(actor);
  const [row] = await db
    .select({
      storageKey: knowledgeFiles.storageKey,
      name: knowledgeFiles.name,
      type: knowledgeFiles.contentType,
    })
    .from(knowledgeFiles)
    .where(and(eq(knowledgeFiles.id, id), canOpenFile(actor)))
    .limit(1);
  if (!row) throw notFound('That file');
  return { ...(await storage.get(row.storageKey, range)), name: row.name, type: row.type };
}

/** Takes the file away from readers. One that a draft or a live guide uses stays. */
export async function removeFile(db: Database, actor: Actor, id: string): Promise<void> {
  assertWriter(actor);
  await db.transaction(async (tx) => {
    const [file] = await tx
      .select({ name: knowledgeFiles.name })
      .from(knowledgeFiles)
      .where(and(eq(knowledgeFiles.id, id), isNull(knowledgeFiles.archivedAt)))
      .for('update');
    if (!file) throw notFound('That file');
    const [user] = await tx
      .select({ title: knowledgeGuides.title })
      .from(knowledgeGuides)
      .innerJoin(knowledgeFiles, eq(knowledgeFiles.id, id))
      .where(and(sql`${knowledgeGuides.status} <> 'archived'`, guideShows))
      .limit(1);
    if (user)
      throw conflict(
        `The guide "${user.title || 'Untitled guide'}" uses this file. Take it out of the guide first.`,
        'in_use',
      );
    await tx
      .update(knowledgeFiles)
      .set({ archivedAt: new Date() })
      .where(eq(knowledgeFiles.id, id));
    await recordAudit(tx, actor.userId, 'knowledge.file_removed', 'knowledge_file', id, {
      name: file.name,
    });
  });
}
