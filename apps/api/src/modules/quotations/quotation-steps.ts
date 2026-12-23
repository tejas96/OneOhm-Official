import type { QuotationDetail } from '@oneohm/api-contracts';
import type { DatabaseExecutor } from '@oneohm/database';
import { dayText, todayIn } from '@oneohm/shared';
import { conflict } from '../../common/http/errors';
import { subsidyTakenBy } from './subsidy-claim';

type StepFacts = Pick<QuotationDetail, 'status' | 'validUntil' | 'discountPendingApproval'>;

/** The price is given up to a day; after it the customer needs a new one (QA A-34). */
function assertPriceStands(quotation: StepFacts, today: string): void {
  if (quotation.validUntil >= today) return;
  throw conflict(
    `This price ended on ${dayText(quotation.validUntil)}. Revise the quotation first.`,
    'price_ended',
  );
}

/** Accepted, rejected and replaced quotations are locked (PRD 3.5). */
export function assertStillOpen(quotation: Pick<StepFacts, 'status'>): void {
  if (!['draft', 'sent'].includes(quotation.status))
    throw conflict('This quotation is closed. Make a new revision instead.', 'not_open');
}

export function assertSendable(quotation: StepFacts, today: string = todayIn()): void {
  if (quotation.discountPendingApproval)
    throw conflict('The discount needs approval before sending.', 'discount_pending');
  if (!['draft', 'sent'].includes(quotation.status))
    throw conflict('Only open quotations can be sent.', 'not_open');
  assertPriceStands(quotation, today);
}

export function assertAcceptable(quotation: StepFacts, today: string = todayIn()): void {
  if (quotation.discountPendingApproval)
    throw conflict('The discount needs approval first.', 'discount_pending');
  if (quotation.status === 'draft')
    // QA F30: the customer accepts what they were sent, so a draft is sent first.
    throw conflict('Send the quotation to the customer first; then mark it accepted.', 'not_sent');
  if (quotation.status !== 'sent')
    throw conflict('Only open quotations can be accepted.', 'not_open');
  assertPriceStands(quotation, today);
}

/** One home gets one subsidy (QA A-36): a second sale there may not promise it again. */
export async function assertSubsidyFree(
  db: DatabaseExecutor,
  quotation: { readonly subsidyPaise: number; readonly number: string },
  propertyId: string,
): Promise<void> {
  if (quotation.subsidyPaise <= 0) return;
  const taken = await subsidyTakenBy(db, propertyId, quotation.number);
  if (!taken) return;
  throw conflict(
    `This home already has project ${taken.code}, and that project gets the one subsidy. Make a new quotation for this home: its price will have no subsidy.`,
    'subsidy_taken',
  );
}
