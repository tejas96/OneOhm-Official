import type { Capability } from '../identity/capabilities';
import type { DocumentCategory } from './document-categories';

/**
 * Papers that show who a customer is or how they bank: ID proof, income proof, loan papers
 * and the passbook or cheque filed for the subsidy. Only people who work with them see them.
 */
export const PRIVATE_DOCUMENT_CATEGORIES = [
  'customer_kyc',
  'income_proof',
  'bank_loan',
  'subsidy',
] as const satisfies readonly DocumentCategory[];

/** Reports that print the customer's Aadhaar number in full. */
export const PRIVATE_REPORT_KEYS = ['wcr'] as const;

export const isPrivatePaper = (paper: {
  readonly category: string;
  readonly reportKey?: string | null;
}): boolean =>
  (PRIVATE_DOCUMENT_CATEGORIES as readonly string[]).includes(paper.category) ||
  (PRIVATE_REPORT_KEYS as readonly string[]).includes(paper.reportKey ?? '');

/** Work that needs these papers: DISCOM, subsidy, loans, finance and running the project. */
const NEEDS_THEM: readonly Capability[] = [
  'documents.manage',
  'customers.identity',
  'loans.manage',
  'subsidy.manage',
  'discom.manage',
];

/**
 * How far a person's work lets them into private papers: `all`; `before_project` for
 * people who sign customers up and collect the papers until a project starts; or `own`
 * (only what they added themselves or what belongs to a task given to them).
 */
export type PrivatePaperReach = 'all' | 'before_project' | 'own';

export function privatePaperReach(holds: (capability: Capability) => boolean): PrivatePaperReach {
  if (NEEDS_THEM.some(holds)) return 'all';
  return holds('customers.manage') ? 'before_project' : 'own';
}
