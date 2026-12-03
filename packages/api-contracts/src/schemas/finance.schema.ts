import {
  AGEING_BUCKETS,
  INVOICE_MATCH_STATUSES,
  LEDGER_ACCOUNT_TYPES,
  TDS_MAX_BP,
} from '@oneohm/domain';
import { z } from 'zod';
import { calendarDateSchema, idSchema, instantSchema, paiseSchema } from '../common/primitives';
import { userRefSchema } from './crm.schema';
import { openLinkSchema } from './payment-link.schema';

export const payerSchema = z.enum(['customer', 'bank']);
export const moneyInMethodSchema = z.enum([
  'cash',
  'cheque',
  'bank_transfer',
  'upi',
  'razorpay',
  'bank_disbursement',
]);
export const moneyOutMethodSchema = z.enum(['cash', 'cheque', 'bank_transfer', 'upi']);
export const ageingBucketSchema = z.enum(AGEING_BUCKETS);

/** One milestone still owed, with what to do next (PRD 3.11). */
export const receivableSchema = z.object({
  milestoneId: idSchema,
  projectId: idSchema,
  projectCode: z.string(),
  customerName: z.string(),
  payer: payerSchema,
  label: z.string(),
  amountPaise: paiseSchema,
  paidPaise: paiseSchema,
  outstandingPaise: paiseSchema,
  status: z.enum(['upcoming', 'due', 'partly_paid']),
  dueOn: calendarDateSchema.nullable(),
  daysSinceDue: z.number().int().nullable(),
  bucket: ageingBucketSchema.nullable(),
  /** "Customer payment pending" vs "Waiting for bank disbursement" vs not due yet. */
  nextAction: z.enum(['collect_from_customer', 'claim_from_bank', 'not_due_yet']),
  link: openLinkSchema,
});
export type Receivable = z.infer<typeof receivableSchema>;

export const receivedPaymentSchema = z.object({
  id: idSchema,
  /** Receipts are numbered per financial year; reversal rows have none. */
  receiptNumber: z.string().nullable(),
  projectId: idSchema,
  projectCode: z.string(),
  customerName: z.string(),
  milestoneLabel: z.string().nullable(),
  payer: payerSchema,
  method: moneyInMethodSchema,
  amountPaise: paiseSchema,
  /** TDS the customer deducted; the money that arrived is the amount less this. */
  tdsPaise: paiseSchema,
  receivedOn: calendarDateSchema,
  reference: z.string().nullable(),
  reversed: z.boolean(),
  reversesPaymentId: idSchema.nullable(),
  reversalReason: z.string().nullable(),
  /** False when its milestone had a refund: reversing would count it twice (QA F36). */
  reversible: z.boolean().optional(),
  /** When it was recorded, to order it among refunds and credit on the same day. */
  createdAt: instantSchema,
});
export type ReceivedPayment = z.infer<typeof receivedPaymentSchema>;

export const payableSchema = z.object({
  id: idSchema,
  projectId: idSchema.nullable(),
  projectCode: z.string().nullable(),
  party: z.enum(['vendor', 'contractor', 'employee']),
  partyName: z.string(),
  description: z.string(),
  billNumber: z.string().nullable(),
  amountPaise: paiseSchema,
  dueOn: calendarDateSchema,
  status: z.enum(['pending', 'approved', 'paid', 'cancelled']),
  overdue: z.boolean(),
  approvedBy: userRefSchema.nullable(),
  approvedAt: instantSchema.nullable(),
  paidOn: calendarDateSchema.nullable(),
  paidMethod: moneyInMethodSchema.nullable(),
  paidReference: z.string().nullable(),
  createdAt: instantSchema,
  /** Vendor advances set against the bill; only the rest is paid out. */
  advanceAdjustedPaise: paiseSchema,
  /** For a bill waiting approval: paid advance on its order that approval will set against it (QA F51). */
  advanceOpenPaise: paiseSchema.optional(),
  /** The vendor's own invoice total, and how it compares with the order (PRD 3.10). */
  vendorInvoicePaise: paiseSchema.nullable(),
  invoiceMatch: z.object({
    status: z.enum(INVOICE_MATCH_STATUSES),
    differencePaise: z.number().int(),
  }),
  /** GST inside the amount, when known; TDS is worked out on the rest. */
  gstPaise: paiseSchema,
  /** TDS held for the government (PRD 3.11): rate in basis points and amount. */
  tdsBp: z.number().int(),
  tdsPaise: paiseSchema,
  /** What still goes to the payee: amount less TDS and advances set off. */
  toPayPaise: paiseSchema,
  /** Paid so far, in parts or in full (payments that were not reversed). */
  paidPaise: paiseSchema,
  /** What is still to pay: `toPayPaise` less `paidPaise`, never below zero. */
  leftPaise: paiseSchema,
});
export type Payable = z.infer<typeof payableSchema>;

/** Before approval: the vendor's invoice total and the TDS rate on the bill. */
export const payableReviewSchema = z.object({
  vendorInvoicePaise: paiseSchema.nonnegative().nullable(),
  tdsBp: z.number().int().min(0).max(TDS_MAX_BP, 'At most 20%.'),
});
export type PayableReview = z.infer<typeof payableReviewSchema>;

const ageingSchema = z.object({
  current: paiseSchema,
  days_31_60: paiseSchema,
  days_61_90: paiseSchema,
  days_over_90: paiseSchema,
});

export const financeOverviewSchema = z.object({
  balances: z.object({ bankPaise: paiseSchema, cashPaise: paiseSchema, gatewayPaise: paiseSchema }),
  receivables: z.object({
    customerPaise: paiseSchema,
    bankPaise: paiseSchema,
    advancesPaise: paiseSchema,
    /** Customer payments not due yet. */
    notDueYetPaise: paiseSchema,
    /** Loan disbursements not due yet (the bank's share still to come). */
    bankNotDueYetPaise: paiseSchema,
    ageing: ageingSchema,
  }),
  payables: z.object({
    awaitingApprovalPaise: paiseSchema,
    awaitingApprovalCount: z.number().int(),
    approvedUnpaidPaise: paiseSchema,
    dueThisWeekPaise: paiseSchema,
    overduePaise: paiseSchema,
  }),
  /** Money in (received) and out (bills paid) for the last six months, oldest first. */
  monthly: z.array(z.object({ month: z.string(), inPaise: paiseSchema, outPaise: paiseSchema })),
});
export type FinanceOverview = z.infer<typeof financeOverviewSchema>;

export const lendingPartnerSchema = z.object({
  id: idSchema,
  name: z.string(),
  requiredDocuments: z.array(z.string()),
  disbursement: z.enum(['single', 'tranches']),
  /** A parts lender's split; new loan projects plan their tranches by it (PRD 7.2). */
  tranchePattern: z.array(z.object({ label: z.string(), shareBp: z.number().int() })),
  notes: z.string().nullable(),
  active: z.boolean(),
});
export type LendingPartner = z.infer<typeof lendingPartnerSchema>;

export const loanStatusSchema = z.enum([
  'collecting_documents',
  'submitted',
  'sanctioned',
  'disbursing',
  'disbursed',
  'rejected',
]);

export const loanTrancheSchema = z.object({
  id: idSchema,
  label: z.string(),
  amountPaise: paiseSchema,
  expectedOn: calendarDateSchema.nullable(),
  status: z.enum(['planned', 'claimed', 'received']),
  claimedOn: calendarDateSchema.nullable(),
  paymentId: idSchema.nullable(),
});

/** Bank finance for one loan project, kept consistent with its bank milestone. */
export const projectLoanSchema = z.object({
  projectId: idSchema,
  projectCode: z.string(),
  customerName: z.string(),
  /** False until finance first saves the loan; until then it shows what the project knows. */
  started: z.boolean(),
  version: z.number().int().nullable(),
  lendingPartnerId: idSchema.nullable(),
  lenderName: z.string(),
  applicationNumber: z.string().nullable(),
  status: loanStatusSchema,
  sanctionedPaise: paiseSchema.nullable(),
  sanctionedOn: calendarDateSchema.nullable(),
  documents: z.array(z.object({ name: z.string(), received: z.boolean() })),
  notes: z.string().nullable(),
  bankMilestoneId: idSchema.nullable(),
  bankSharePaise: paiseSchema,
  receivedPaise: paiseSchema,
  /** The claim task is done (or the bank milestone is due) and money is still owed. */
  readyToClaim: z.boolean(),
  tranches: z.array(loanTrancheSchema),
});
export type ProjectLoan = z.infer<typeof projectLoanSchema>;

export const journalEntrySchema = z.object({
  id: idSchema,
  number: z.number().int(),
  entryDate: calendarDateSchema,
  memo: z.string(),
  sourceType: z.string(),
  projectCode: z.string().nullable(),
  reversedByNumber: z.number().int().nullable(),
  reversesNumber: z.number().int().nullable(),
  postedBy: userRefSchema.nullable(),
  lines: z.array(
    z.object({
      accountCode: z.string(),
      accountName: z.string(),
      debitPaise: paiseSchema,
      creditPaise: paiseSchema,
    }),
  ),
});
export type JournalEntry = z.infer<typeof journalEntrySchema>;

export const trialBalanceSchema = z.object({
  accounts: z.array(
    z.object({
      code: z.string(),
      name: z.string(),
      type: z.enum(LEDGER_ACCOUNT_TYPES),
      debitPaise: paiseSchema,
      creditPaise: paiseSchema,
      /** In the account's normal direction (debit for assets and expenses). */
      balancePaise: paiseSchema,
    }),
  ),
  totalDebitPaise: paiseSchema,
  totalCreditPaise: paiseSchema,
  balanced: z.boolean(),
  entries: z.number().int(),
});
export type TrialBalance = z.infer<typeof trialBalanceSchema>;
