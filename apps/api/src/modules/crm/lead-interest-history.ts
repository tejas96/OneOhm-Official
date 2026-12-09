import type { LeadDetail, LeadInterestInput } from '@oneohm/api-contracts';
import { type DatabaseExecutor, lendingPartners } from '@oneohm/database';
import { eq } from 'drizzle-orm';

const TEMPERATURE = { hot: 'Hot', warm: 'Warm', cold: 'Cold' } as const;
const label = (value: keyof typeof TEMPERATURE | null | undefined) =>
  value ? TEMPERATURE[value] : 'not set';

/** The bank name a change asks for: a listed partner's name, or the typed one. */
async function bankName(
  db: DatabaseExecutor,
  bank: NonNullable<LeadInterestInput['loanBank']>,
): Promise<string> {
  if (!('partnerId' in bank)) return bank.name.trim();
  const [partner] = await db
    .select({ name: lendingPartners.name })
    .from(lendingPartners)
    .where(eq(lendingPartners.id, bank.partnerId));
  return partner?.name ?? 'a listed bank';
}

/**
 * One history line for a temperature or loan change, e.g. "Temperature: Hot → Cold." or
 * "Wants a loan, bank: State Bank of India." Null when neither changed.
 */
export async function interestChangeNote(
  db: DatabaseExecutor,
  current: Pick<LeadDetail, 'temperature' | 'wantsLoan' | 'loanBank'>,
  patch: LeadInterestInput,
): Promise<string | null> {
  const parts: string[] = [];
  if (patch.temperature !== undefined && patch.temperature !== current.temperature) {
    parts.push(`Temperature: ${label(current.temperature)} → ${label(patch.temperature)}.`);
  }
  const wants = patch.loanBank ? true : patch.wantsLoan;
  if (wants === false && current.wantsLoan) parts.push('No longer wants a loan.');
  if (wants === true) {
    const bank = patch.loanBank ? await bankName(db, patch.loanBank) : null;
    const changedBank = bank !== null && bank !== current.loanBank?.name;
    if (!current.wantsLoan || changedBank) {
      parts.push(bank ? `Wants a loan, bank: ${bank}.` : 'Wants a loan.');
    }
  }
  return parts.length > 0 ? parts.join(' ') : null;
}
