import { knowledgeFiles, knowledgeGuides } from '@oneohm/database';
import { and, type SQL, sql } from 'drizzle-orm';
import type { Actor } from '../../common/auth/actor';
import type { Database } from '../../config/core.module';
import { readableGuides, rolesFit, writesGuides } from './guide-access';

/** The guide lists the file: as its video or in its files. */
export const guideLists: SQL = sql`(
  "knowledge_guides"."video_file_id" = "knowledge_files"."id" OR EXISTS (
    SELECT 1 FROM "knowledge_guide_files" gf
    WHERE gf."guide_id" = "knowledge_guides"."id" AND gf."file_id" = "knowledge_files"."id"
  )
)`;

/** The guide lists the file, or shows it as the picture of a step. */
export const guideShows: SQL = sql`(
  ${guideLists} OR "knowledge_guides"."steps" @>
    jsonb_build_array(jsonb_build_object('pictureFileId', "knowledge_files"."id"))
)`;

/** A file added on its own, for everyone or for one of the person's roles. */
export const mayFind = (actor: Actor): SQL =>
  sql`(${knowledgeFiles.standalone} AND ${rolesFit(actor, knowledgeFiles.roleKeys)})`;

/** Writers open any file; readers what they may find, or what a guide they may read shows. */
export const canOpenFile = (actor: Actor): SQL =>
  writesGuides(actor)
    ? sql`true`
    : sql`(${knowledgeFiles.archivedAt} IS NULL AND (${mayFind(actor)} OR EXISTS (
        SELECT 1 FROM ${knowledgeGuides} WHERE ${and(readableGuides(actor), guideShows)}
      )))`;

/** The departments a file shows under: its own, and those of the guides that list it. */
export const departmentsOfFile = (actor: Actor): SQL => sql`(
  SELECT ${knowledgeFiles.department} AS "place" WHERE ${mayFind(actor)}
  UNION
  SELECT ${knowledgeGuides.department} FROM ${knowledgeGuides}
  WHERE ${and(readableGuides(actor), guideLists)}
)`;

/** How many files and videos each department shows this person. */
export async function countFiles(
  db: Database,
  actor: Actor,
): Promise<Map<string, { files: number; videos: number }>> {
  const result = await db.execute<{ place: string; files: number; videos: number }>(sql`
    SELECT d."place",
      count(*) FILTER (WHERE ${knowledgeFiles.contentType} NOT LIKE 'video/%')::int AS "files",
      count(*) FILTER (WHERE ${knowledgeFiles.contentType} LIKE 'video/%')::int AS "videos"
    FROM ${knowledgeFiles} CROSS JOIN LATERAL ${departmentsOfFile(actor)} d
    WHERE ${knowledgeFiles.archivedAt} IS NULL AND d."place" IS NOT NULL
    GROUP BY d."place"`);
  return new Map(result.rows.map((row) => [row.place, row]));
}
