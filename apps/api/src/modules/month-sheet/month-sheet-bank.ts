import { type DatabaseExecutor, personIdentity } from '@oneohm/database';
import { inArray } from 'drizzle-orm';
import type { MaskedBank } from './month-sheet-csv';

/** Each person's salary bank account, masked, for the payroll export. */
export async function maskedBanks(
  db: DatabaseExecutor,
  userIds: readonly string[],
): Promise<Map<string, MaskedBank>> {
  if (userIds.length === 0) return new Map();
  const rows = await db
    .select({
      userId: personIdentity.userId,
      holder: personIdentity.bankHolderName,
      last4: personIdentity.bankAccountLast4,
      ifsc: personIdentity.bankIfsc,
    })
    .from(personIdentity)
    .where(inArray(personIdentity.userId, [...userIds]));
  return new Map(
    rows.map((row) => [
      row.userId,
      { holder: row.holder, account: row.last4 ? `•••• ${row.last4}` : null, ifsc: row.ifsc },
    ]),
  );
}
