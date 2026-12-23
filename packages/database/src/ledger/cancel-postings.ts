import { ACCOUNT } from '@oneohm/domain';
import { formatInr, todayIn } from '@oneohm/shared';
import { and, eq, isNotNull, sql } from 'drizzle-orm';
import type { DatabaseExecutor } from '../client';
import { journalEntries, paymentMilestones, payments } from '../schema';
import { postJournal } from './post-journal';
import { reverseEntry } from './receivable-postings';

/**
 * A cancelled project is owed nothing more (QA A-40). What fell due is taken back out of the
 * receivables, the sales and the GST; money already paid towards it is held as an advance
 * again, so it can be refunded; and no milestone stays due. Call it in the transaction that
 * cancels the project, with no tax invoice standing.
 */
export async function postProjectCancelled(
  db: DatabaseExecutor,
  project: { readonly id: string; readonly code: string },
  userId: string,
): Promise<void> {
  const due = await db
    .select()
    .from(paymentMilestones)
    .where(and(eq(paymentMilestones.projectId, project.id), isNotNull(paymentMilestones.dueAt)));
  for (const milestone of due) {
    const [entry] = await db
      .select({
        id: journalEntries.id,
        number: journalEntries.number,
        projectId: journalEntries.projectId,
      })
      .from(journalEntries)
      .where(
        and(
          eq(journalEntries.sourceType, 'milestone_due'),
          eq(journalEntries.sourceId, milestone.id),
        ),
      );
    const paidPaise = await paidTowards(db, milestone.id);
    if (entry) {
      await reverseEntry(db, entry, userId, `${project.code} cancelled`);
      if (paidPaise > 0)
        await postJournal(db, {
          entryDate: todayIn('Asia/Kolkata'),
          memo: `${project.code} · ${formatInr(paidPaise)} paid for ${milestone.label} held for the ${milestone.payer} (project cancelled)`,
          sourceType: 'reversal',
          sourceId: `cancelled:${milestone.id}`,
          projectId: project.id,
          postedByUserId: userId,
          lines: [
            {
              account:
                milestone.payer === 'bank'
                  ? ACCOUNT.bankLoanReceivables
                  : ACCOUNT.customerReceivables,
              debitPaise: paidPaise,
              creditPaise: 0,
            },
            { account: ACCOUNT.advancesReceived, debitPaise: 0, creditPaise: paidPaise },
          ],
        });
    }
    await db
      .update(paymentMilestones)
      .set({
        dueAt: null,
        ...(paidPaise > 0 ? {} : { status: 'upcoming' as const }),
        updatedAt: new Date(),
      })
      .where(eq(paymentMilestones.id, milestone.id));
  }
}

async function paidTowards(db: DatabaseExecutor, milestoneId: string): Promise<number> {
  const [paid] = await db
    .select({ total: sql<string>`coalesce(sum(${payments.amountPaise}), 0)` })
    .from(payments)
    .where(eq(payments.milestoneId, milestoneId));
  return Number(paid?.total ?? 0);
}
