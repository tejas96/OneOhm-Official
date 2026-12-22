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
  /** The whole label: a part of one proves nothing ("tax invoice" is no property paper). */
  readonly label: RegExp;
  /** Null: the label alone does not say it. */
  readonly folder: DocumentCategory | ((facts: PaperFacts) => DocumentCategory | null);
  /** The words put before the file name; none uses the old label itself. */
  readonly words?: string;
  /** A name that matches already says it. */
  readonly says?: RegExp;
}

const takesLoan = (facts: PaperFacts) => facts.loanPaper || facts.wantsLoan;

/** The label "invoice" also holds internal stock papers and names nobody can place. */
function invoiceFolder({ fileName }: PaperFacts): DocumentCategory | null {
  if (/^(sales|credit ?note)/i.test(fileName)) return 'invoice_receipt';
  return /^stock/i.test(fileName) ? 'vendor' : null;
}

/** Labels are compared in small letters, with `_` read as a space and end dots left out. */
const RULES: readonly Rule[] = [
  {
    label: /^(electricity|light) bill$/,
    folder: 'electricity_bill',
    words: 'Electricity bill',
    says: /bill/i,
  },
  {
    label: /^aa?dh?aa?r ?(card)?$/,
    folder: 'customer_kyc',
    words: 'Aadhaar card',
    says: /aa?dh?aa?r/i,
  },
  {
    label: /^pan card$/,
    folder: 'customer_kyc',
    words: 'PAN card',
    says: /(^|[^a-z])pan([^a-z]|$)/i,
  },
  { label: /^voter (card|id)$/, folder: 'customer_kyc', words: 'Voter card', says: /voter/i },
  { label: /^roof view$/, folder: 'site_photo', words: 'Roof view', says: /roof/i },
  { label: /^front view$/, folder: 'site_photo', words: 'Front view', says: /front/i },
  { label: /^meter box$/, folder: 'site_photo', words: 'Meter box', says: /meter/i },
  { label: /^(side view|site image|gps photo)$/, folder: 'site_photo' },
  { label: /^(gi|ji|ge)o ?tag( photo| picture)?$/, folder: 'site_photo' },
  { label: /^earthing( location| view| chi jaga.*)?$/, folder: 'site_photo' },
  { label: /^inverter (location|chi jaga)$/, folder: 'site_photo' },
  { label: /^panels?( \/)? structure installation view$/, folder: 'site_photo' },
  { label: /^(8 ?(a|अ)( uta?ara| uatara)?|7\/12|tax rec[eipt]+)$/, folder: 'property' },
  { label: /^quotation?$/, folder: 'quotation', words: 'Quotation', says: /quot/i },
  { label: /^invoice$/, folder: invoiceFolder, says: /./ },
  { label: /^(electrical|fabrication) material list$/, folder: 'vendor' },
  // The subsidy is paid into this account, so the new app asks for it under Subsidy.
  {
    label:
      /^(bank|bank (passbook|cheque|check|details|account details)|passbook|cheque|cheque (account details|for subsidy))$/,
    folder: (facts) => (facts.loanPaper ? 'bank_loan' : 'subsidy'),
  },
  { label: /^bank statement$/, folder: 'bank_loan' },
  { label: /^report$/, folder: (facts) => (takesLoan(facts) ? 'bank_loan' : null) },
  {
    label: /(^| )loan application$/,
    folder: 'bank_loan',
    words: 'Loan application',
    says: /loan/i,
  },
  // A letter for more load comes from the DISCOM; for a site with a loan it is the bank's.
  {
    label: /^sanction( letter| latter)?$/,
    folder: (facts) => (takesLoan(facts) ? 'bank_loan' : 'discom'),
    words: 'Sanction letter',
    says: /sanction/i,
  },
  {
    label:
      /^(feasibility|release order|rts status|net metering agreement|sd paid receipt|e ?-?tok[ae]n)$/,
    folder: 'discom',
  },
  // A death certificate is a name-change paper; the new app keeps those under DISCOM.
  {
    label: /^(मृत्यू पत्र|मृत्यू पत्र|mrutyu dakhala)$/,
    folder: 'discom',
    words: 'Death certificate',
  },
  {
    label: /^dcr( certificate)?$/,
    folder: 'dcr_certificate',
    words: 'DCR certificate',
    says: /dcr/i,
  },
  { label: /^wcr$/, folder: 'statutory_report', words: 'WCR', says: /wcr/i },
];

const plain = (label: string) =>
  label
    .normalize('NFC')
    .toLowerCase()
    .replace(/[_\s]+/g, ' ')
    .replace(/[. ]+$/, '')
    .trim();
const ruleOf = (label: string) => RULES.find((rule) => rule.label.test(plain(label)));

/** What the label says, one word for all its spellings: "adhar_card" is "Aadhaar card". */
export const kindOf = (label: string) => ruleOf(label)?.words ?? plain(label);

/** Where the paper goes in the new app. */
export function folderOf(facts: PaperFacts): Folder {
  const folder = ruleOf(facts.label)?.folder ?? null;
  const category = typeof folder === 'function' ? folder(facts) : folder;
  if (category) return { category, unsure: false };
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
  /** What its label says (`kindOf`). */
  readonly kind: string;
  readonly unsure: boolean;
  readonly createdAt: Date;
}

/**
 * The same file added twice under the same label is kept once: per site, and for an ID card
 * once per customer. Under two labels it is two papers, for one scan can hold PAN and Aadhaar.
 * A copy with an unclear label goes when a clear one is there. The first upload wins.
 */
export function keepOnce<T extends Copy>(papers: readonly T[]) {
  const best = [...papers].sort(
    (a, b) =>
      Number(a.unsure) - Number(b.unsure) ||
      a.createdAt.getTime() - b.createdAt.getTime() ||
      a.id.localeCompare(b.id),
  );
  const keep: T[] = [];
  const seen = new Map<string, string>();
  const twice: { id: string; keptAs: string }[] = [];
  for (const paper of best) {
    const site = isPersonDocumentCategory(paper.category) ? 'any site' : paper.propertyId;
    const file = `${paper.customerId}|${paper.propertyId}|${paper.sha256}`;
    const label = `${paper.customerId}|${site}|${paper.sha256}|${paper.kind}`;
    const first = seen.get(paper.unsure ? file : label);
    if (first) twice.push({ id: paper.id, keptAs: first });
    else {
      keep.push(paper);
      seen.set(label, paper.id);
      if (!seen.has(file)) seen.set(file, paper.id);
    }
  }
  return { keep, twice };
}
