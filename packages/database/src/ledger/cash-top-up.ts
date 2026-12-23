import { ACCOUNT, type CashSource, cashTopUpPosting } from '@oneohm/domain';
import { and, eq, sql } from 'drizzle-orm';
import type { DatabaseExecutor } from '../client';
import { journalEntries, journalLines } from '../schema';
import { postJournal } from './post-journal';
import { reverseEntry } from './receivable-postings';

/** Cash OneOhm holds now, by the books: what came in less what was paid out or banked. */
export async function cashInHand(db: DatabaseExecutor): Promise<number> {
  const [row] = await db
    .select({
      total: sql<string>`coalesce(sum(${journalLines.debitPaise} - ${journalLines.creditPaise}), 0)`,
    })
    .from(journalLines)
    .where(eq(journalLines.accountCode, ACCOUNT.cash));
  return Number(row?.total ?? 0);
}

/**
 * More cash was paid out than OneOhm held: the missing part came out of the bank or from the
 * owner, booked once per payment (`paidId`), so cash in hand never goes below zero.
 */
export async function postCashTopUp(
  db: DatabaseExecutor,
  input: {
    readonly paidId: string;
    readonly from: CashSource;
    readonly amountPaise: number;
    readonly paidOn: string;
    readonly userId: string | null;
  },
): Promise<void> {
  if (input.amountPaise <= 0) return;
  await postJournal(db, {
    entryDate: input.paidOn,
    memo:
      input.from === 'bank'
        ? 'Cash taken out of the bank to pay with'
        : 'Cash put in by the owner to pay with',
    sourceType: 'cash_top_up',
    sourceId: input.paidId,
    postedByUserId: input.userId,
    lines: cashTopUpPosting(input.from, input.amountPaise),
  });
}

/** The payment was a mistake, so the cash it was paid with never moved either. */
export async function reverseCashTopUp(
  db: DatabaseExecutor,
  paidId: string,
  userId: string | null,
  reason: string,
): Promise<void> {
  const [entry] = await db
    .select({
      id: journalEntries.id,
      number: journalEntries.number,
      projectId: journalEntries.projectId,
    })
    .from(journalEntries)
    .where(and(eq(journalEntries.sourceType, 'cash_top_up'), eq(journalEntries.sourceId, paidId)))
    .limit(1);
  if (entry) await reverseEntry(db, entry, userId, reason);
}
