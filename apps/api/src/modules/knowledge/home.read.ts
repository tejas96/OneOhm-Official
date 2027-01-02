import type { GuideCard, KnowledgeHome, KnowledgeRecent } from '@oneohm/api-contracts';
import { knowledgeFiles, knowledgeGuides } from '@oneohm/database';
import {
  departmentsOfRoles,
  KNOWLEDGE_DEPARTMENTS,
  type KnowledgeDepartment,
} from '@oneohm/domain';
import { and, asc, desc, eq, gt, isNotNull, isNull, type SQL, sql } from 'drizzle-orm';
import type { Actor } from '../../common/auth/actor';
import type { Database } from '../../config/core.module';
import { countFiles } from './file-access';
import { assertStaff, readableGuides, rolesFit } from './guide-access';
import { cardColumns, cardOf, recentReads } from './guide-card';

const START_HERE = 3;
const SHOWN = 5;

/**
 * Pinned guides to begin with: the person's own department first, then Using OneOhm. Someone
 * whose role is no single department (an admin) also gets the pinned guides of the others.
 */
async function startHere(db: Database, actor: Actor): Promise<GuideCard[]> {
  const own = departmentsOfRoles(actor.roleKeys);
  const place = (department: KnowledgeDepartment): number | null => {
    if (own.includes(department)) return 0;
    if (department === 'using_oneohm') return 1;
    return own.length === 0 ? 2 : null;
  };
  const cases: SQL[] = KNOWLEDGE_DEPARTMENTS.flatMap((department) => {
    const at = place(department);
    return at === null ? [] : [sql`when ${department}::text then ${at}::int`];
  });
  const order = sql`case ${knowledgeGuides.department} ${sql.join(cases, sql` `)} end`;
  const rows = await db
    .select(cardColumns())
    .from(knowledgeGuides)
    .where(and(readableGuides(actor), eq(knowledgeGuides.pinned, true), isNotNull(order)))
    .orderBy(order, desc(knowledgeGuides.updatedAt), asc(knowledgeGuides.id))
    .limit(START_HERE);
  return rows.map(cardOf);
}

/** The newest guides and files together, by the day people could first open them. */
async function recentlyAdded(db: Database, actor: Actor): Promise<KnowledgeRecent[]> {
  const guides = await db
    .select({
      id: knowledgeGuides.id,
      title: knowledgeGuides.title,
      department: knowledgeGuides.department,
      addedAt: knowledgeGuides.publishedAt,
    })
    .from(knowledgeGuides)
    .where(and(readableGuides(actor), isNotNull(knowledgeGuides.publishedAt)))
    .orderBy(desc(knowledgeGuides.publishedAt), asc(knowledgeGuides.id))
    .limit(SHOWN);
  const files = await db
    .select({
      id: knowledgeFiles.id,
      title: knowledgeFiles.name,
      department: knowledgeFiles.department,
      contentType: knowledgeFiles.contentType,
      addedAt: knowledgeFiles.createdAt,
    })
    .from(knowledgeFiles)
    .where(
      and(
        eq(knowledgeFiles.standalone, true),
        isNull(knowledgeFiles.archivedAt),
        rolesFit(actor, knowledgeFiles.roleKeys),
      ),
    )
    .orderBy(desc(knowledgeFiles.createdAt), asc(knowledgeFiles.id))
    .limit(SHOWN);
  return [
    ...guides.map((guide) => ({
      ...guide,
      kind: 'guide' as const,
      contentType: null,
      addedAt: (guide.addedAt ?? new Date(0)).toISOString(),
    })),
    ...files.map((file) => ({
      ...file,
      kind: 'file' as const,
      addedAt: file.addedAt.toISOString(),
    })),
  ]
    .sort((a, b) => b.addedAt.localeCompare(a.addedAt))
    .slice(0, SHOWN);
}

export async function readHome(db: Database, actor: Actor): Promise<KnowledgeHome> {
  assertStaff(actor);
  const [first, guides, files, popular, recent] = await Promise.all([
    startHere(db, actor),
    db
      .select({ department: knowledgeGuides.department, count: sql<number>`count(*)::int` })
      .from(knowledgeGuides)
      .where(readableGuides(actor))
      .groupBy(knowledgeGuides.department),
    countFiles(db, actor),
    db
      .select(cardColumns())
      .from(knowledgeGuides)
      .where(and(readableGuides(actor), gt(recentReads(), 0)))
      .orderBy(desc(recentReads()), desc(knowledgeGuides.updatedAt), asc(knowledgeGuides.id))
      .limit(SHOWN),
    recentlyAdded(db, actor),
  ]);
  return {
    startHere: first,
    departments: KNOWLEDGE_DEPARTMENTS.map((key) => ({
      key,
      guides: guides.find((row) => row.department === key)?.count ?? 0,
      files: files.get(key)?.files ?? 0,
      videos: files.get(key)?.videos ?? 0,
    })),
    popular: popular.map(cardOf),
    recent,
  };
}
