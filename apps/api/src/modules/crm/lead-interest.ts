import type { LeadInterestInput, LeadLoan, LoanBank } from '@oneohm/api-contracts';
import { type DatabaseExecutor, leads, lendingPartners } from '@oneohm/database';
import { desc, eq, inArray, sql } from 'drizzle-orm';
import { invalid } from '../../common/http/errors';

type LeadRow = typeof leads.$inferSelect;
type InterestColumns = Partial<
  Pick<LeadRow, 'temperature' | 'wantsLoan' | 'loanBankPartnerId' | 'loanBankName'>
>;

/** An ORDER BY part: hot leads before the rest when the follow-up day and time are equal. */
export const hotFirst = desc(sql`coalesce(${leads.temperature} = 'hot', false)`);

/**
 * The lead columns for the temperature and loan fields that were sent. "No loan" clears
 * the bank; a bank sent on its own means the customer wants a loan.
 */
export async function interestColumns(
  db: DatabaseExecutor,
  input: LeadInterestInput,
): Promise<InterestColumns> {
  const columns: InterestColumns = {};
  if (input.temperature !== undefined) columns.temperature = input.temperature;
  if (input.wantsLoan !== undefined) columns.wantsLoan = input.wantsLoan;
  const bank = input.wantsLoan === false ? null : input.loanBank;
  if (bank === null || input.wantsLoan === false) {
    columns.loanBankPartnerId = null;
    columns.loanBankName = null;
  }
  if (!bank) return columns;
  columns.wantsLoan = true;
  if ('partnerId' in bank) {
    await assertActivePartner(db, bank.partnerId);
    return { ...columns, loanBankPartnerId: bank.partnerId, loanBankName: null };
  }
  return { ...columns, loanBankPartnerId: null, loanBankName: bank.name.trim() };
}

async function assertActivePartner(db: DatabaseExecutor, id: string): Promise<void> {
  const [partner] = await db
    .select({ active: lendingPartners.active })
    .from(lendingPartners)
    .where(eq(lendingPartners.id, id))
    .limit(1);
  if (!partner?.active) {
    throw invalid('That bank is not on the lending partners list.', {
      loanBank: 'Pick a bank from the list, or choose Other bank.',
    });
  }
}

/** Each lead's bank as the API shows it, the listed bank by its current name. */
export async function loanBanksOf(
  db: DatabaseExecutor,
  rows: ReadonlyArray<Pick<LeadRow, 'id' | 'loanBankPartnerId' | 'loanBankName'>>,
): Promise<Map<string, LoanBank>> {
  const ids = [...new Set(rows.map((row) => row.loanBankPartnerId).filter((id) => id !== null))];
  const partners = ids.length
    ? await db
        .select({ id: lendingPartners.id, name: lendingPartners.name })
        .from(lendingPartners)
        .where(inArray(lendingPartners.id, ids))
    : [];
  const banks = new Map<string, LoanBank>();
  for (const row of rows) {
    const partner = partners.find((entry) => entry.id === row.loanBankPartnerId);
    if (partner) banks.set(row.id, { partnerId: partner.id, name: partner.name });
    else if (row.loanBankName) banks.set(row.id, { partnerId: null, name: row.loanBankName });
  }
  return banks;
}

/** The loan the quotation's lead asked for; null when there is no lead or no loan. */
export async function leadLoanOf(
  db: DatabaseExecutor,
  leadId: string | null,
): Promise<LeadLoan | null> {
  if (!leadId) return null;
  const [lead] = await db
    .select({
      wantsLoan: leads.wantsLoan,
      partnerId: leads.loanBankPartnerId,
      name: leads.loanBankName,
    })
    .from(leads)
    .where(eq(leads.id, leadId))
    .limit(1);
  if (!lead?.wantsLoan) return null;
  return { partnerId: lead.partnerId, name: lead.partnerId ? null : lead.name };
}
