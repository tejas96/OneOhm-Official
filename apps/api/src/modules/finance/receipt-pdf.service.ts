import { Inject, Injectable } from '@nestjs/common';
import {
  customers,
  milestoneCredits,
  paymentMilestones,
  payments,
  projects,
  properties,
  quotations,
} from '@oneohm/database';
import { receivedMoney } from '@oneohm/domain';
import { amountInWords, formatInr } from '@oneohm/shared';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { conflict, notFound } from '../../common/http/errors';
import { DATABASE, type Database } from '../../config/core.module';
import { CatalogService } from '../catalog/catalog.service';
import { CompanyAssetsService } from '../documents/company-assets.service';
import { pdfFileName } from '../reports/pdf-file-name';
import { PdfRendererService } from '../reports/pdf-renderer.service';
import { formatPhone } from '../reports/quotation-document';
import { assetText, brandFontCss, logoDataUri, stampDataUri } from '../reports/report-assets';
import { engine } from '../reports/report-handlebars';
import type { PdfFile } from '../reports/report-pdf.service';
import { receiptTotals } from './receipt-totals';

const METHOD_LABEL = {
  cash: 'Cash',
  cheque: 'Cheque',
  bank_transfer: 'Bank transfer',
  upi: 'UPI',
  razorpay: 'Online payment',
  bank_disbursement: 'Bank loan disbursement',
} as const;

const longDate = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Asia/Kolkata',
});

let compiled: ReturnType<typeof engine.compile> | null = null;

/** A receipt for every payment received (PRD 3.11), signed and stamped like the quotation. */
@Injectable()
export class ReceiptPdfService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly catalog: CatalogService,
    private readonly renderer: PdfRendererService,
    private readonly assets: CompanyAssetsService,
  ) {}

  async render(paymentId: string): Promise<PdfFile> {
    const [row] = await this.db
      .select({
        payment: payments,
        project: projects,
        customer: customers,
        property: properties,
        totalPaise: quotations.totalPaise,
        subsidyPaise: quotations.subsidyPaise,
        milestone: paymentMilestones.label,
      })
      .from(payments)
      .innerJoin(projects, eq(projects.id, payments.projectId))
      .innerJoin(customers, eq(customers.id, projects.customerId))
      .innerJoin(properties, eq(properties.id, projects.propertyId))
      .innerJoin(quotations, eq(quotations.id, projects.quotationId))
      .leftJoin(paymentMilestones, eq(paymentMilestones.id, payments.milestoneId))
      .where(eq(payments.id, paymentId))
      .limit(1);
    if (!row) throw notFound('That payment');
    const { payment, project, customer, property } = row;
    if (payment.reversesPaymentId) throw conflict('A reversal has no receipt of its own.');
    const number = payment.receiptNumber;
    if (!number) throw notFound('A receipt number for that payment');
    // Compared inside PostgreSQL: its timestamps carry microseconds a JS Date would drop.
    const [toDate] = await this.db
      .select({ total: sql<string>`coalesce(sum(${payments.amountPaise}), 0)` })
      .from(payments)
      .where(
        and(
          eq(payments.projectId, project.id),
          sql`${payments.createdAt} <= (select p.created_at from payments p where p.id = ${payment.id})`,
        ),
      );
    const received = Number(toDate?.total ?? 0);
    // The self-survey discount given (off a payment, or paid out by hand) is not owed any more.
    const [discount] = await this.db
      .select({ total: sql<string>`coalesce(sum(${milestoneCredits.amountPaise}), 0)` })
      .from(milestoneCredits)
      .where(
        and(
          eq(milestoneCredits.projectId, project.id),
          inArray(milestoneCredits.status, ['applied', 'paid_out']),
        ),
      );
    const [reversal] = await this.db
      .select({ on: payments.receivedOn, reason: payments.reversalReason })
      .from(payments)
      .where(eq(payments.reversesPaymentId, payment.id))
      .limit(1);
    const company = await this.catalog.company();
    const bank = payment.payer === 'bank';

    const view = {
      number,
      date: longDate.format(new Date(`${payment.receivedOn}T12:00:00+05:30`)),
      company: {
        name: company.legalName,
        brand: company.brandName,
        address: company.fullAddress,
        gstin: company.gstin,
        email: company.email,
        phones: company.phones.join(' · '),
        signatory: company.signatoryName,
        designation: company.signatoryDesignation,
      },
      project: { code: project.code },
      customer: { phone: formatPhone(customer.phoneE164) },
      receivedFrom: bank ? (project.lenderName ?? 'Lending bank') : customer.name,
      onBehalfOf: bank ? customer.name : null,
      site: [property.addressLine, property.city, property.district]
        .map((part) => part?.trim() ?? '')
        .filter(
          (part, index, all) => part !== '' && part.toLowerCase() !== all[index - 1]?.toLowerCase(),
        )
        .join(', '),
      amount: formatInr(payment.amountPaise),
      amountInWords: amountInWords(payment.amountPaise),
      towards: row.milestone ?? 'Project payment',
      method: METHOD_LABEL[payment.method],
      reference: payment.reference,
      // A business customer's TDS settles the milestone too; the receipt shows the split.
      tds:
        payment.tdsPaise > 0
          ? { money: formatInr(receivedMoney(payment)), amount: formatInr(payment.tdsPaise) }
          : null,
      totals: receiptTotals(row.totalPaise, Number(discount?.total ?? 0), received),
      subsidyNote:
        row.subsidyPaise > 0
          ? `For information: the expected government subsidy of ${formatInr(row.subsidyPaise)} is paid by the government directly to the customer and is not part of this receipt.`
          : null,
      cancelled: reversal
        ? `Cancelled: this payment was reversed on ${longDate.format(new Date(`${reversal.on}T12:00:00+05:30`))}${reversal.reason ? ` (${reversal.reason})` : ''}.`
        : null,
      // The logo, signature and stamp uploaded in Settings → Company, as on the quotation.
      logo: (await this.assets.dataUris()).logo ?? logoDataUri(),
      stamp: await this.assets
        .dataUris()
        .then((images) => images.signature ?? images.stamp ?? stampDataUri()),
    };
    compiled ??= engine.compile(assetText('receipt', 'receipt.hbs'));
    const style = `<style>${brandFontCss()}\n${assetText('quotation', 'quotation.css')}\n${assetText('receipt', 'receipt.css')}</style>`;
    const html = compiled(view).replace('</head>', `${style}</head>`);
    const content = await this.renderer.render(html, {
      footer: `${company.legalName} · Receipt ${number}`,
    });
    return { fileName: pdfFileName(number), content };
  }
}
