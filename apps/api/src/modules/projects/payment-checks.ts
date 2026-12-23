import { type DatabaseExecutor, projectLoans } from '@oneohm/database';
import { customerTdsProblem } from '@oneohm/domain';
import { dayText, formatInr } from '@oneohm/shared';
import { eq } from 'drizzle-orm';
import { conflict, invalid } from '../../common/http/errors';

export interface NewPayment {
  milestoneId: string;
  /** The money that arrived. */
  amountPaise: number;
  /** TDS a business customer deducted (PRD 3.11): it settles the milestone too. */
  tdsPaise?: number | undefined;
  method: 'cash' | 'cheque' | 'bank_transfer' | 'upi' | 'razorpay' | 'bank_disbursement';
  receivedOn: string;
  reference?: string | null | undefined;
  /** Online payments only: the gateway's payment ID and the fee it kept. */
  gatewayPaymentId?: string | null | undefined;
  gatewayFeePaise?: number | null | undefined;
  /** Paid out of the customer's credit (an earlier overpayment), not new money. */
  paidFromCredit?: boolean | undefined;
  /** Cash or cheque: who holds it, and the cheque's details (see payment-handling). */
  collectedByUserId?: string | null | undefined;
  chequeNumber?: string | null | undefined;
  chequeBank?: string | null | undefined;
  chequeDate?: string | null | undefined;
}

export const receivedMessage = (amountPaise: number, tdsPaise: number, label: string) =>
  tdsPaise > 0
    ? `${formatInr(amountPaise)} received (${label}), with ${formatInr(tdsPaise)} TDS deducted by the customer.`
    : `${formatInr(amountPaise)} received (${label}).`;

const TDS_PROBLEM = {
  not_by_bank: 'TDS is recorded only on a customer payment by bank transfer, UPI or cheque.',
  too_high: 'That is more than a fifth of the payment. Check the TDS amount.',
} as const;

/** TDS a customer deducted must come with bank money and look like TDS. */
export function checkCustomerTds(payer: 'customer' | 'bank', input: NewPayment, tdsPaise: number) {
  const problem = customerTdsProblem({
    method: input.method,
    payer,
    fromCredit: input.paidFromCredit ?? false,
    receivedPaise: input.amountPaise,
    tdsPaise,
  });
  if (problem) throw invalid(TDS_PROBLEM[problem], { tdsPaise: TDS_PROBLEM[problem] });
}

/**
 * The bank's share is paid only as a bank disbursement, and only once the loan's sanction
 * is on record (QA F29: Finance → Loans, amount and date).
 */
export async function checkBankPayment(
  db: DatabaseExecutor,
  projectId: string,
  { method, receivedOn }: Pick<NewPayment, 'method' | 'receivedOn'>,
): Promise<void> {
  if (method !== 'bank_disbursement') {
    throw invalid('The bank share is recorded as a bank disbursement.', {
      method: 'Choose bank disbursement.',
    });
  }
  const [loan] = await db
    .select({ sanctionedOn: projectLoans.sanctionedOn, status: projectLoans.status })
    .from(projectLoans)
    .where(eq(projectLoans.projectId, projectId))
    .limit(1);
  if (loan?.status === 'rejected')
    throw conflict(
      'The bank rejected this loan, so nothing can be received from it.',
      'loan_rejected',
    );
  if (!loan?.sanctionedOn)
    throw conflict(
      "Record the bank's sanction first: Finance → Loans → this project → sanctioned amount and date.",
      'loan_not_sanctioned',
    );
  if (receivedOn < loan.sanctionedOn)
    throw invalid('The bank cannot pay before it approved the loan.', {
      receivedOn: `The loan was approved on ${dayText(loan.sanctionedOn)}.`,
    });
}
