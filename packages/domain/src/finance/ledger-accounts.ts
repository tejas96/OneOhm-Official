/**
 * OneOhm's chart of accounts for the double-entry ledger (PRD 3.11). Codes are fixed
 * in code so automatic postings always land in the same place; names are what
 * finance reads. The subsidy is never revenue or a receivable, so it has no account.
 */
export const LEDGER_ACCOUNT_TYPES = ['asset', 'liability', 'equity', 'income', 'expense'] as const;
export type LedgerAccountType = (typeof LEDGER_ACCOUNT_TYPES)[number];

export interface LedgerAccount {
  readonly code: string;
  readonly name: string;
  readonly type: LedgerAccountType;
}

export const LEDGER_ACCOUNTS = [
  { code: '1000', name: 'Bank account', type: 'asset' },
  { code: '1010', name: 'Cash in hand', type: 'asset' },
  { code: '1015', name: 'Cheques in hand', type: 'asset' },
  { code: '1020', name: 'Payment gateway clearing', type: 'asset' },
  { code: '1100', name: 'Customer receivables', type: 'asset' },
  { code: '1110', name: 'Bank loan receivables', type: 'asset' },
  { code: '1200', name: 'Vendor advances', type: 'asset' },
  { code: '1300', name: 'TDS receivable (deducted by customers)', type: 'asset' },
  { code: '1310', name: 'GST input credit', type: 'asset' },
  { code: '2000', name: 'Vendor payables', type: 'liability' },
  { code: '2010', name: 'Contractor payables', type: 'liability' },
  { code: '2020', name: 'Referral and commission payables', type: 'liability' },
  { code: '2030', name: 'Employee payables (claims and bonuses)', type: 'liability' },
  { code: '2100', name: 'Advances received', type: 'liability' },
  { code: '2110', name: 'Customer credit', type: 'liability' },
  { code: '2200', name: 'GST output', type: 'liability' },
  { code: '2300', name: 'TDS payable', type: 'liability' },
  { code: '3000', name: "Owner's capital", type: 'equity' },
  { code: '4000', name: 'Project revenue', type: 'income' },
  { code: '5000', name: 'Material cost', type: 'expense' },
  { code: '5010', name: 'Installation and labour cost', type: 'expense' },
  { code: '5020', name: 'Payment gateway fees', type: 'expense' },
  { code: '5030', name: 'Marketing: referral rewards', type: 'expense' },
  { code: '5040', name: 'Reseller commission', type: 'expense' },
  { code: '5050', name: 'Staff travel and conveyance', type: 'expense' },
  { code: '5060', name: 'Staff bonuses and incentives', type: 'expense' },
  { code: '5070', name: 'Office and other costs', type: 'expense' },
] as const satisfies readonly LedgerAccount[];

export type LedgerAccountCode = (typeof LEDGER_ACCOUNTS)[number]['code'];

export const ACCOUNT = {
  bank: '1000',
  cash: '1010',
  chequesInHand: '1015',
  gateway: '1020',
  customerReceivables: '1100',
  bankLoanReceivables: '1110',
  vendorAdvances: '1200',
  tdsReceivable: '1300',
  gstInput: '1310',
  vendorPayables: '2000',
  contractorPayables: '2010',
  incentivePayables: '2020',
  employeePayables: '2030',
  advancesReceived: '2100',
  customerCredit: '2110',
  gstOutput: '2200',
  tdsPayable: '2300',
  capital: '3000',
  revenue: '4000',
  materialCost: '5000',
  installationCost: '5010',
  gatewayFees: '5020',
  referralRewards: '5030',
  resellerCommission: '5040',
  staffTravel: '5050',
  staffBonuses: '5060',
  officeCosts: '5070',
} as const satisfies Record<string, LedgerAccountCode>;

/** Assets and expenses grow with debits; liabilities, equity and income with credits. */
export function debitNormal(type: LedgerAccountType): boolean {
  return type === 'asset' || type === 'expense';
}
