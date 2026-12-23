import { cashInHand, postCashTopUp, type Transaction } from '@oneohm/database';
import type { CashSource } from '@oneohm/domain';
import { formatInr, todayIn } from '@oneohm/shared';
import { sql } from 'drizzle-orm';
import { conflict } from '../../common/http/errors';

/** A payment out of OneOhm that may be made in cash. */
export interface CashOut {
  readonly method: string;
  readonly amountPaise: number;
  readonly paidOn: string;
  /** Where the missing cash came from, when OneOhm does not hold enough. */
  readonly cashFrom?: CashSource | undefined;
  /** What to do when the cash is not there, in place of "pay another way". */
  readonly otherWay?: string;
}

/**
 * Cash can be paid out only when it is there. Call it before the payment is booked: it
 * returns what is missing, or refuses (`cash_short`) until the person says where that cash
 * came from. Then hand the result to `bookCashSource` with the payment's id.
 */
export async function cashMissing(tx: Transaction, input: CashOut): Promise<number> {
  if (input.method !== 'cash') return 0;
  // One cash payment at a time, so two together cannot both use the same notes.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('oneohm:cash-out'))`);
  const held = Math.max(0, await cashInHand(tx));
  const missing = Math.max(0, input.amountPaise - held);
  if (missing > 0 && !input.cashFrom) {
    throw conflict(
      `You have ${formatInr(held)} cash in hand. Say where the other ${formatInr(missing)} came from, or ${input.otherWay ?? 'pay another way'}.`,
      'cash_short',
      { cashInHandPaise: held, missingPaise: missing },
    );
  }
  return missing;
}

/** Books the missing cash as taken from the bank or put in by the owner. */
export async function bookCashSource(
  tx: Transaction,
  input: CashOut,
  missingPaise: number,
  paid: { readonly id: string; readonly userId: string | null },
): Promise<void> {
  if (missingPaise <= 0 || !input.cashFrom) return;
  await postCashTopUp(tx, {
    paidId: paid.id,
    from: input.cashFrom,
    amountPaise: missingPaise,
    paidOn: input.paidOn,
    userId: paid.userId,
  });
}

/** The cash question for a commission or reward that was just marked paid. */
export const cashOutOf = (
  row: { amountPaise: number; paidMethod: string | null; paidOn: string | null },
  cashFrom: CashSource | undefined,
): CashOut => ({
  method: row.paidMethod ?? '',
  amountPaise: row.amountPaise,
  paidOn: row.paidOn ?? todayIn(),
  cashFrom,
});
