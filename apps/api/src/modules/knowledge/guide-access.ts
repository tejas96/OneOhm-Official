import { knowledgeGuides } from '@oneohm/database';
import { and, eq, or, type SQL, type SQLWrapper, sql } from 'drizzle-orm';
import { type Actor, assertCan, can } from '../../common/auth/actor';
import { forbidden } from '../../common/http/errors';

/** The Knowledge Centre is for OneOhm's own people, not partners or resellers. */
export function assertStaff(actor: Actor): void {
  if (actor.kind !== 'staff') throw forbidden('The Knowledge centre is for OneOhm staff.');
}

export const writesGuides = (actor: Actor): boolean => can(actor, 'knowledge.manage');

export function assertWriter(actor: Actor): void {
  assertStaff(actor);
  assertCan(actor, 'knowledge.manage');
}

/** The row is for everyone, or for one of the person's roles; who writes guides sees all. */
export function rolesFit(actor: Actor, roleKeys: SQLWrapper): SQL {
  if (writesGuides(actor)) return sql`true`;
  return sql`(${roleKeys} = '{}' OR ${roleKeys} && ${sql.param([...actor.roleKeys])}::text[])`;
}

/** Published guides this person may read: what lists, counts, search and files go by. */
export const readableGuides = (actor: Actor): SQL =>
  and(eq(knowledgeGuides.status, 'published'), rolesFit(actor, knowledgeGuides.roleKeys)) as SQL;

/** Any guide this person may open: readers the published ones, writers all of them. */
export const visibleGuides = (actor: Actor): SQL =>
  or(writesGuides(actor) ? sql`true` : undefined, readableGuides(actor)) as SQL;
