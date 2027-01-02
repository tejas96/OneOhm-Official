import { knowledgeFiles, knowledgeGuides } from '@oneohm/database';
import { type SQL, sql } from 'drizzle-orm';
import type { Actor } from '../../common/auth/actor';
import type { Database } from '../../config/core.module';
import { readableGuides, rolesFit } from './guide-access';

/** The guide shows the file to people: as its video or in its list of files. */
export const guideLists = sql`(
  "knowledge_guides"."video_file_id" = "knowledge_files"."id" OR EXISTS (
    SELECT 1 FROM "knowledge_guide_files" gf
    WHERE gf."guide_id" = "knowledge_guides"."id" AND gf."file_id" = "knowledge_files"."id"
  )
)`;

/** The departments a file shows under: its own, and those of the guides that list it. */
const departmentsOfFile = (actor: Actor): SQL => sql`(
  SELECT ${knowledgeFiles.department} AS "place"
  WHERE ${knowledgeFiles.standalone} AND ${rolesFit(actor, knowledgeFiles.roleKeys)}
  UNION
  SELECT ${knowledgeGuides.department} FROM ${knowledgeGuides}
  WHERE ${readableGuides(actor)} AND ${guideLists}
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
