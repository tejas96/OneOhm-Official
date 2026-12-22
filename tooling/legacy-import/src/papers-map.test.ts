import { CUSTOMER_DOCUMENT_CATEGORIES, isDocumentCategory } from '@oneohm/domain';
import { describe, expect, it } from 'vitest';
import { folderOf, keepOnce, type PaperFacts, paperName } from './papers-map.js';

const facts = (over: Partial<PaperFacts>): PaperFacts => ({
  label: 'electricity_bill',
  fileName: 'IMG_2031.jpg',
  loanPaper: false,
  wantsLoan: false,
  contentType: 'image/jpeg',
  ...over,
});
const folder = (label: string, over: Partial<PaperFacts> = {}) =>
  folderOf(facts({ label, ...over })).category;
const customerSees = (category: string) =>
  (CUSTOMER_DOCUMENT_CATEGORIES as readonly string[]).includes(category);

describe('the folder of an old customer paper', () => {
  it.each([
    ['electricity_bill', 'electricity_bill'],
    ['light_bill', 'electricity_bill'],
    ['pan_card', 'customer_kyc'],
    ['aadhar_card', 'customer_kyc'],
    ['aadhaar_card', 'customer_kyc'],
    ['adhar_card', 'customer_kyc'],
    ['adharcard', 'customer_kyc'],
    ['adhar', 'customer_kyc'],
    ['voter_card', 'customer_kyc'],
    ['roof_view', 'site_photo'],
    ['front_view', 'site_photo'],
    ['side view', 'site_photo'],
    ['meter_box', 'site_photo'],
    ['site_image', 'site_photo'],
    ['gio tag photo', 'site_photo'],
    ['jio_tag', 'site_photo'],
    ['gps photo', 'site_photo'],
    ['earthing chi jaga ani meter ithech bsnar ahe', 'site_photo'],
    ['inverter chi jaga', 'site_photo'],
    ['panels_/_structure_installation_view', 'site_photo'],
    ['8_a_utara', 'property'],
    ['8 अ', 'property'],
    ['7/12', 'property'],
    ['tax_recipt', 'property'],
    ['quotatio', 'quotation'],
    ['feasibility', 'discom'],
    ['e_tokan', 'discom'],
    ['rts_status', 'discom'],
    ['net_metering_agreement', 'discom'],
    ['sd_paid_receipt', 'discom'],
    // A death certificate is a name-change paper, which the new app files under DISCOM.
    ['मृत्यू पत्र', 'discom'],
    ['mrutyu_dakhala', 'discom'],
    ['dcr_certificate', 'dcr_certificate'],
    ['wcr', 'statutory_report'],
    ['bank_statement', 'bank_loan'],
    ['some_persons_loan_application', 'bank_loan'],
    ['adarsh_loan_application', 'bank_loan'],
    ['adhar card..', 'customer_kyc'],
    ['jiotag_picture', 'site_photo'],
  ])('%s goes to %s', (label, category) => {
    expect(folder(label)).toBe(category);
    expect(isDocumentCategory(category)).toBe(true);
    expect(folderOf(facts({ label })).unsure).toBe(false);
  });

  it('files a passbook or cheque under Subsidy, and under Bank and loan when it is a loan paper', () => {
    for (const label of ['bank_passbook', 'passbook', 'cheque', 'bank_details', 'bank details']) {
      expect(folder(label)).toBe('subsidy');
      expect(folder(label, { loanPaper: true })).toBe('bank_loan');
    }
  });

  it('files a sanction letter under DISCOM, and under Bank and loan when the site takes a loan', () => {
    expect(folder('sanction_letter')).toBe('discom');
    expect(folder('sanction_latter', { wantsLoan: true })).toBe('bank_loan');
    expect(folder('sanction', { loanPaper: true })).toBe('bank_loan');
  });

  it('keeps an ID card or bill of a loan in its own folder, where the checklist looks', () => {
    expect(folder('pan_card', { loanPaper: true })).toBe('customer_kyc');
    expect(folder('electricity_bill', { loanPaper: true })).toBe('electricity_bill');
  });

  it('never shows an internal stock paper to the customer', () => {
    const invoice = { contentType: 'application/pdf' as const };
    expect(folder('invoice', { ...invoice, fileName: 'Sales_INV_25-26_12.pdf' })).toBe(
      'invoice_receipt',
    );
    expect(folder('invoice', { ...invoice, fileName: 'Credit Note_CN1-2.pdf' })).toBe(
      'invoice_receipt',
    );
    for (const [label, fileName] of [
      ['invoice', 'Stock Journal_41.pdf'],
      ['electrical_material_list', 'list.jpg'],
      ['fabrication_material_list', 'list.jpg'],
    ] as const)
      expect(customerSees(folder(label, { fileName }))).toBe(false);
  });

  it('is unsure about a report, unless the site takes a loan', () => {
    expect(folderOf(facts({ label: 'report' })).unsure).toBe(true);
    expect(folder('report', { loanPaper: true })).toBe('bank_loan');
    expect(folder('report', { wantsLoan: true })).toBe('bank_loan');
  });

  it('is unsure about an "invoice" whose name is not a sales paper, so customers do not see it', () => {
    const found = folderOf(
      facts({ label: 'invoice', fileName: 'Ramesh 14.pdf', contentType: 'application/pdf' }),
    );
    expect(found).toEqual({ category: 'vendor', unsure: true });
  });

  it.each(['tax_invoice', 'front_aadhaar', 'inverter_invoice', 'panel_warranty', 'roof_quotation'])(
    'does not guess from a part of a label: %s',
    (label) => expect(folderOf(facts({ label })).unsure).toBe(true),
  );

  it('marks a label it does not know as unsure, and keeps the file with the staff', () => {
    for (const contentType of ['image/jpeg', 'application/pdf'] as const) {
      for (const label of ['other', 'contract', 'final_file', '', 'a label from next week']) {
        const found = folderOf(facts({ label, contentType }));
        expect(found.unsure).toBe(true);
        expect(customerSees(found.category)).toBe(false);
      }
    }
  });
});

describe('the name of an old customer paper', () => {
  it('puts the old label first, so PAN and Aadhaar stay apart in one folder', () => {
    expect(paperName(facts({ label: 'pan_card' }))).toBe('PAN card - IMG_2031.jpg');
    expect(paperName(facts({ label: 'adhar_card' }))).toBe('Aadhaar card - IMG_2031.jpg');
    expect(paperName(facts({ label: 'roof_view' }))).toBe('Roof view - IMG_2031.jpg');
    expect(paperName(facts({ label: 'earthing chi jaga' }))).toBe(
      'Earthing chi jaga - IMG_2031.jpg',
    );
  });

  it('drops a name only a phone made up, and keeps one that says something', () => {
    const made = 'rn_image_picker_lib_temp_d53db5f8-6446-4a75-9ba4-d17c1699d3ea.jpg';
    expect(paperName(facts({ label: 'pan_card', fileName: made }))).toBe('PAN card.jpg');
    expect(paperName(facts({ label: 'pan_card', fileName: made, loanPaper: true }))).toBe(
      'PAN card (loan).jpg',
    );
    const plainId = 'd53db5f8-6446-4a75-9ba4-d17c1699d3ea.jpg';
    expect(paperName(facts({ label: 'side view', fileName: plainId }))).toBe('Side view.jpg');
    expect(paperName(facts({ label: '', fileName: made }))).toBe('Photo.jpg');
    expect(
      paperName(facts({ label: '7/12', fileName: 'Gat 41.pdf', contentType: 'application/pdf' })),
    ).toBe('7/12 - Gat 41.pdf');
  });

  it('leaves a name that already says it, and marks a loan paper', () => {
    expect(paperName(facts({ label: 'pan_card', fileName: 'Pan Card.jpg' }))).toBe('Pan Card.jpg');
    expect(
      paperName(
        facts({ label: 'invoice', fileName: 'Sales_INV_1.pdf', contentType: 'application/pdf' }),
      ),
    ).toBe('Sales_INV_1.pdf');
    expect(paperName(facts({ label: 'electricity_bill', loanPaper: true }))).toBe(
      'Electricity bill - IMG_2031 (loan).jpg',
    );
  });

  it('takes the ending from the content, drops folders, and keeps a long name within 150 letters', () => {
    expect(paperName(facts({ fileName: 'scan.jpg', contentType: 'application/pdf' }))).toBe(
      'Electricity bill - scan.pdf',
    );
    expect(paperName(facts({ fileName: 'C:\\photos\\bill.jpeg' }))).toBe('bill.jpg');
    const long = paperName(facts({ label: 'roof_view', fileName: `${'x'.repeat(300)}.jpg` }));
    expect(long.length).toBeLessThanOrEqual(154);
    expect(long.endsWith('.jpg')).toBe(true);
  });
});

describe('the same file added twice', () => {
  const paper = (over: object) => ({
    id: 'a',
    customerId: 'c1',
    propertyId: 's1',
    sha256: 'same',
    category: 'electricity_bill',
    kind: 'Electricity bill',
    unsure: false,
    createdAt: new Date('2026-05-01'),
    ...over,
  });

  it('is kept once per site, with the first upload date', () => {
    const { keep, twice } = keepOnce([
      paper({ id: 'late', createdAt: new Date('2026-06-01') }),
      paper({ id: 'first' }),
    ]);
    expect(keep.map((p) => p.id)).toEqual(['first']);
    expect(twice).toEqual([{ id: 'late', keptAs: 'first' }]);
  });

  it('prefers the copy with a known label', () => {
    const { keep } = keepOnce([
      paper({ id: 'unsure', unsure: true, category: 'site_photo', kind: 'other' }),
      paper({ id: 'known', createdAt: new Date('2026-07-01') }),
    ]);
    expect(keep.map((p) => p.id)).toEqual(['known']);
  });

  it('is kept on each site of the customer, but an ID card only once per customer', () => {
    expect(keepOnce([paper({ id: 'a' }), paper({ id: 'b', propertyId: 's2' })]).keep).toHaveLength(
      2,
    );
    const id = { category: 'customer_kyc' };
    expect(
      keepOnce([paper({ id: 'a', ...id }), paper({ id: 'b', propertyId: 's2', ...id })]).keep,
    ).toHaveLength(1);
  });

  it('is kept under each label: one scan can hold PAN and Aadhaar', () => {
    const { keep } = keepOnce([
      paper({ id: 'pan', category: 'customer_kyc', kind: 'PAN card' }),
      paper({ id: 'aadhaar', category: 'customer_kyc', kind: 'Aadhaar card' }),
      paper({ id: 'bill' }),
      paper({ id: 'proof', category: 'property', kind: '7/12' }),
    ]);
    expect(keep.map((p) => p.id).sort()).toEqual(['aadhaar', 'bill', 'pan', 'proof']);
  });

  it('is kept for each customer who has it', () => {
    expect(keepOnce([paper({ id: 'a' }), paper({ id: 'b', customerId: 'c2' })]).keep).toHaveLength(
      2,
    );
  });
});
