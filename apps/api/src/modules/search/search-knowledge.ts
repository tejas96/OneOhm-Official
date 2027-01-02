import { knowledgeGuides } from '@oneohm/database';
import { and, desc } from 'drizzle-orm';
import { matchRank } from '../../common/search-match';
import { readableGuides } from '../knowledge/guide-access';
import { matchGuide } from '../knowledge/guide-read';
import { type Finder, factsOf, hitOf } from './search-hit';

/** Published how-to guides this person may read, by title, summary or the words of a step. */
export const findGuides: Finder = async ({ db, actor, words, raw, limit }) => {
  const rows = await db
    .select({
      id: knowledgeGuides.id,
      title: knowledgeGuides.title,
      summary: knowledgeGuides.summary,
    })
    .from(knowledgeGuides)
    .where(and(readableGuides(actor), matchGuide(words)))
    .orderBy(matchRank(raw, [knowledgeGuides.title]), desc(knowledgeGuides.updatedAt))
    .limit(limit);
  return rows.map((row) => hitOf('guides', row.id, row.title, { facts: factsOf(row.summary) }));
};
