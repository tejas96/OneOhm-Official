// Pure old → new rules for customer papers: the folder, the name, and one copy of each file.
// Owner rules: docs/migration/specs/papers-decisions.md. No database or network here.
import {
  type AcceptedFileType,
  type DocumentCategory,
  isImageType,
  isPersonDocumentCategory,
} from '@oneohm/domain';

/** What the old app knew about one file, and the type found in its bytes. */
export interface PaperFacts {
  /** The old free-text tag, for example `pan_card` or `roof_view`. */
  readonly label: string;
  readonly fileName: string;
  /** Filed on a loan, or marked "loan document" on the site. */
  readonly loanPaper: boolean;
  /** The site asked for a loan. */
  readonly wantsLoan: boolean;
  readonly contentType: AcceptedFileType;
}

export interface Folder {
  readonly category: DocumentCategory;
  /** The old label does not say what the file is: kept with the staff, and listed for them. */
  readonly unsure: boolean;
}

interface Rule {
  readonly label: RegExp;
  readonly folder: DocumentCategory | ((facts: PaperFacts) => DocumentCategory);
  /** The words put before the file name; none keeps the name as it is. */
  readonly words?: string;
  /** A name that matches already says it. */
  readonly says?: RegExp;
}

const loanOr = (other: DocumentCategory) => (facts: PaperFacts) =>
  facts.loanPaper ? 'bank_loan' : other;

/** First match wins. Labels are compared in small letters with `_` read as a space. */
const RULES: readonly Rule[] = [
  {
    label: /^(electricity|light) ?bill/,
    folder: 'electricity_bill',
    words: 'Electricity bill',
    says: /bill/i,
  },
  { label: /^aa?dh?aa?r/, folder: 'customer_kyc', words: 'Aadhaar card', says: /aa?dh?aa?r/i },
  {
    label: /^pan ?card/,
    folder: 'customer_kyc',
    words: 'PAN card',
    says: /(^|[^a-z])pan([^a-z]|$)/i,
  },
  { label: /^voter/, folder: 'customer_kyc', words: 'Voter card', says: /voter/i },
  { label: /^roof/, folder: 'site_photo', words: 'Roof view', says: /roof/i },
  { label: /^front/, folder: 'site_photo', words: 'Front view', says: /front/i },
  { label: /^meter ?box/, folder: 'site_photo', words: 'Meter box', says: /meter/i },
  {
    label: /^(side view|site image|gps photo|(gi|ji|ge)o ?tag|earthing|inverter|panels?)/,
    folder: 'site_photo',
  },
  { label: /^(8 ?(a|अ)( |$)|7\/12|tax )/, folder: 'property' },
  { label: /^quotati/, folder: 'quotation', words: 'Quotation', says: /quot/i },
  // The label "invoice" also holds internal stock papers, which customers must not see.
  {
    label: /^invoice/,
    folder: (f) => (/^stock/i.test(f.fileName) ? 'vendor' : 'invoice_receipt'),
    says: /./,
  },
  { label: /material list/, folder: 'vendor' },
  // The subsidy is paid into this account, so the new app asks for it under Subsidy.
  {
    label: /^(bank (passbook|cheque|check|details|account)|passbook|cheque|bank$)/,
    folder: loanOr('subsidy'),
  },
  { label: /^(bank statement|report$)/, folder: 'bank_loan' },
  { label: /loan application/, folder: 'bank_loan', words: 'Loan application', says: /loan/i },
  // A letter for more load comes from the DISCOM; for a site with a loan it is the bank's.
  {
    label: /^sanction/,
    folder: (f) => (f.loanPaper || f.wantsLoan ? 'bank_loan' : 'discom'),
    words: 'Sanction letter',
    says: /sanction/i,
  },
  { label: /^(feasib|release order|rts status|net metering|sd paid|e ?-?tok)/, folder: 'discom' },
  // A death certificate is a name-change paper; the new app keeps those under DISCOM.
  { label: /^(मृत्यू|mrutyu)/, folder: 'discom', words: 'Death certificate' },
  { label: /^dcr/, folder: 'dcr_certificate', words: 'DCR certificate', says: /dcr/i },
  { label: /^wcr/, folder: 'statutory_report', words: 'WCR', says: /wcr/i },
];

const plain = (label: string) =>
  label
    .normalize('NFC')
    .toLowerCase()
    .replace(/[_\s]+/g, ' ')
    .trim();
const ruleOf = (label: string) => RULES.find((rule) => rule.label.test(plain(label)));

/** Where the paper goes in the new app. */
export function folderOf(facts: PaperFacts): Folder {
  const rule = ruleOf(facts.label);
  if (rule) {
    const { folder } = rule;
    return { category: typeof folder === 'function' ? folder(facts) : folder, unsure: false };
  }
  // Both folders are for the staff only, so nothing unclear reaches the customer app.
  return { category: isImageType(facts.contentType) ? 'site_photo' : 'vendor', unsure: true };
}

const EXTENSION: Readonly<Record<AcceptedFileType, string>> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'application/pdf': 'pdf',
};
export const extensionOf = (type: AcceptedFileType) => EXTENSION[type];

/** The app's own limit for the name without its ending (apps/api upload-file.ts). */
const NAME_LENGTH = 150;
/** A name made up by a phone or a server: it says nothing about the paper. */
const MADE_UP = /^(rn_image_picker_lib_temp_.*|[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i;

/**
 * The name people see. One folder holds PAN, Aadhaar and voter cards, so the old label goes
 * first, unless the name already says it. The ending comes from the content, never the name.
 */
export function paperName(facts: PaperFacts): string {
  const last = facts.fileName.split(/[\\/]/).pop() ?? '';
  const typed = last.replace(/\.[a-z0-9]{1,5}$/i, '').trim();
  const base = MADE_UP.test(typed) ? '' : typed;
  const rule = ruleOf(facts.label);
  const own = plain(facts.label);
  const words = rule?.words ?? own.charAt(0).toUpperCase() + own.slice(1);
  const before = words && !(base && rule?.says?.test(base)) ? words : '';
  const parts = [before, base].filter(Boolean);
  const said = parts.join(' - ') || (isImageType(facts.contentType) ? 'Photo' : 'Paper');
  const after = facts.loanPaper && !/loan/i.test(said) ? ' (loan)' : '';
  return `${said.slice(0, NAME_LENGTH - after.length).trim()}${after}.${EXTENSION[facts.contentType]}`;
}

interface Copy {
  readonly id: string;
  readonly customerId: string;
  readonly propertyId: string;
  readonly sha256: string;
  readonly category: string;
  readonly unsure: boolean;
  readonly createdAt: Date;
}

/**
 * The same file added twice is kept once: per site, and for an ID card once per customer.
 * A copy with a known label wins, then the first one uploaded.
 */
export function keepOnce<T extends Copy>(papers: readonly T[]) {
  const best = [...papers].sort(
    (a, b) =>
      Number(a.unsure) - Number(b.unsure) ||
      a.createdAt.getTime() - b.createdAt.getTime() ||
      a.id.localeCompare(b.id),
  );
  const kept = new Map<string, T>();
  const twice: { id: string; keptAs: string }[] = [];
  for (const paper of best) {
    const site = isPersonDocumentCategory(paper.category) ? '' : paper.propertyId;
    const key = `${paper.customerId}|${site}|${paper.sha256}`;
    const first = kept.get(key);
    if (first) twice.push({ id: paper.id, keptAs: first.id });
    else kept.set(key, paper);
  }
  return { keep: [...kept.values()], twice };
}
