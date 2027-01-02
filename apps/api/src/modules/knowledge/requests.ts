import type { GuideRequest } from '@oneohm/api-contracts';
import { holdersOf, knowledgeRequests, notify, users } from '@oneohm/database';
import { and, desc, eq, isNull } from 'drizzle-orm';
import type { Actor } from '../../common/auth/actor';
import { tooMany } from '../../common/http/errors';
import type { Database } from '../../config/core.module';
import { currentName } from './file-row';
import { assertStaff, assertWriter } from './guide-access';

/** One person's open requests: more would only bury the managers. */
const OPEN_MAX = 5;

/** Saves the request and alerts everyone who writes guides, except the person who asked. */
export async function requestGuide(
  db: Database,
  actor: Actor,
  text: string,
): Promise<{ id: string }> {
  assertStaff(actor);
  return db.transaction(async (tx) => {
    const open = await tx.$count(
      knowledgeRequests,
      and(eq(knowledgeRequests.askedByUserId, actor.userId), isNull(knowledgeRequests.doneAt)),
    );
    if (open >= OPEN_MAX)
      throw tooMany(`You have ${OPEN_MAX} open requests. Wait until one is answered.`);
    const [row] = await tx
      .insert(knowledgeRequests)
      .values({ text, askedByUserId: actor.userId })
      .returning({ id: knowledgeRequests.id });
    if (!row) throw new Error('Request insert returned nothing.');
    for (const userId of await holdersOf(tx, 'knowledge.manage')) {
      if (userId === actor.userId) continue;
      await notify(
        tx,
        { userId },
        {
          kind: 'knowledge_requested',
          title: 'A guide is wanted',
          body: `${actor.fullName}: ${text}`,
          dedupeKey: `knowledge_requested:${row.id}:${userId}`,
        },
      );
    }
    return row;
  });
}

export async function openRequests(db: Database, actor: Actor): Promise<GuideRequest[]> {
  assertWriter(actor);
  const rows = await db
    .select({
      id: knowledgeRequests.id,
      text: knowledgeRequests.text,
      askedByName: currentName,
      createdAt: knowledgeRequests.createdAt,
    })
    .from(knowledgeRequests)
    .leftJoin(users, eq(users.id, knowledgeRequests.askedByUserId))
    .where(isNull(knowledgeRequests.doneAt))
    .orderBy(desc(knowledgeRequests.createdAt), desc(knowledgeRequests.id))
    .limit(200);
  return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
}

/** Done; closing it again changes nothing. */
export async function closeRequest(db: Database, actor: Actor, id: string): Promise<void> {
  assertWriter(actor);
  await db
    .update(knowledgeRequests)
    .set({ doneAt: new Date(), doneByUserId: actor.userId })
    .where(and(eq(knowledgeRequests.id, id), isNull(knowledgeRequests.doneAt)));
}
