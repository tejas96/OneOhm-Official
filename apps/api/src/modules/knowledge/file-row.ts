import type { KnowledgeFile } from '@oneohm/api-contracts';
import { knowledgeFiles, users } from '@oneohm/database';
import { type SQL, sql } from 'drizzle-orm';

/** A person's name while they work here; someone who left shows no name. */
export const currentName: SQL<string | null> = sql<
  string | null
>`case when ${users.status} = 'active' then ${users.fullName} end`;

/** What every file answer shows; join `users` on the uploader. */
export const FILE_COLUMNS = {
  id: knowledgeFiles.id,
  name: knowledgeFiles.name,
  contentType: knowledgeFiles.contentType,
  sizeBytes: knowledgeFiles.sizeBytes,
  durationSeconds: knowledgeFiles.durationSeconds,
  department: knowledgeFiles.department,
  createdAt: knowledgeFiles.createdAt,
  uploadedByName: currentName,
};

export const fileOf = (
  row: Omit<KnowledgeFile, 'createdAt'> & { readonly createdAt: Date },
): KnowledgeFile => ({
  id: row.id,
  name: row.name,
  contentType: row.contentType,
  sizeBytes: row.sizeBytes,
  durationSeconds: row.durationSeconds,
  department: row.department,
  createdAt: row.createdAt.toISOString(),
  uploadedByName: row.uploadedByName,
});
