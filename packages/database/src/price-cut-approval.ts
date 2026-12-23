import { type SQL, sql } from 'drizzle-orm';
import { quotationLines, quotations } from './schema/quotations.schema';

/**
 * A price cut above the limit in Settings that waits for an approver. The cut is the
 * discount and the "Lower the price" lines together (PRD 3.9), so a quote with no discount
 * can wait too. Only an open quote waits: a replaced or closed one needs nobody (QA A-35).
 * One rule, once in SQL for counts and once on a loaded row.
 */
export const priceCutWaits: SQL = sql`(${quotations.status} in ('draft', 'sent') and ${quotations.discountApprovedByUserId} is null and coalesce((${quotations.snapshot}->>'discountNeedsApproval')::boolean, false))`;

export function priceCutWaitsOn(
  row: Pick<typeof quotations.$inferSelect, 'status' | 'discountApprovedByUserId' | 'snapshot'>,
): boolean {
  const snapshot = row.snapshot as { discountNeedsApproval?: boolean } | null;
  return (
    (row.status === 'draft' || row.status === 'sent') &&
    row.discountApprovedByUserId === null &&
    snapshot?.discountNeedsApproval === true
  );
}

/** How much the price was cut by hand, before GST: what the approver decides on. */
export const priceCutPaise = sql<number>`(${quotations.discountPaise} + coalesce((
  select sum(-cut.amount_paise) from ${quotationLines} cut
   where cut.quotation_id = ${quotations.id} and cut.extra_kind = 'adjustment'
     and cut.amount_paise < 0), 0))::float8`;
