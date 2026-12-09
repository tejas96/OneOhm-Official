import { Inject, Injectable } from '@nestjs/common';
import type { Company, Dispatch, PurchaseOrderDetail } from '@oneohm/api-contracts';
import {
  customers,
  dispatches,
  products,
  projects,
  properties,
  stockLocations,
  vendors,
} from '@oneohm/database';
import { purchaseLineAmount } from '@oneohm/domain';
import { amountInWords, formatInr } from '@oneohm/shared';
import { eq, inArray } from 'drizzle-orm';
import { notFound } from '../../common/http/errors';
import { DATABASE, type Database } from '../../config/core.module';
import { CatalogService } from '../catalog/catalog.service';
import { CompanyAssetsService } from '../documents/company-assets.service';
import { PdfRendererService } from '../reports/pdf-renderer.service';
import { formatPhone } from '../reports/quotation-document';
import { assetText, brandFontCss, logoDataUri, stampDataUri } from '../reports/report-assets';
import { engine } from '../reports/report-handlebars';
import type { PdfFile } from '../reports/report-pdf.service';
import { dispatchList } from './material-read';
import { purchaseOrderDetail } from './purchase-order-read';
import { storeFrom } from './stock-locations';

const longDate = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Asia/Kolkata',
});
const dayOf = (date: string) => longDate.format(new Date(`${date}T12:00:00+05:30`));
const amount = (value: number, unit: string) => `${value.toLocaleString('en-IN')} ${unit}`;
const fileName = (number: string) => `${number.replaceAll('/', '-')}.pdf`;
/**
 * Filled parts joined with commas. A part the text already ends with is left out, so
 * "Kothrud, Pune" then "Pune" (city) and "Pune" (district) reads "Kothrud, Pune".
 */
const joined = (parts: readonly (string | null | undefined)[]) =>
  parts.reduce<string>((text, part) => {
    const next = part?.trim() ?? '';
    const last = text.split(',').at(-1)?.trim().toLowerCase();
    if (next === '' || last === next.toLowerCase()) return text;
    return text === '' ? next : `${text}, ${next}`;
  }, '');

const BANNER: Partial<Record<PurchaseOrderDetail['status'], string>> = {
  draft: 'Draft: not sent to the vendor yet. Do not supply against this copy.',
  cancelled: 'Cancelled: this order is void. Do not supply against it.',
};

let poTemplate: ReturnType<typeof engine.compile> | null = null;
let dcTemplate: ReturnType<typeof engine.compile> | null = null;

/**
 * The store's papers (QA F18, F19): the purchase order to send the vendor, and the
 * delivery challan that travels with the goods to site. Both signed and stamped.
 */
@Injectable()
export class StorePapersPdfService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly catalog: CatalogService,
    private readonly renderer: PdfRendererService,
    private readonly assets: CompanyAssetsService,
  ) {}

  async purchaseOrder(id: string): Promise<PdfFile> {
    const order = await purchaseOrderDetail(this.db, id);
    const [vendor] = await this.db
      .select()
      .from(vendors)
      .where(eq(vendors.id, order.vendorId))
      .limit(1);
    if (!vendor) throw notFound('The vendor of that order');
    const company = await this.catalog.company();
    const codes = await this.productCodes(order.lines.map((line) => line.productId));
    const byKind = company.hsnSacByCategory ?? {};
    const view = {
      ...(await this.letterhead(company)),
      number: order.number,
      orderDate: dayOf(order.orderDate),
      expectedOn: order.expectedOn ? dayOf(order.expectedOn) : null,
      project: order.projectCode
        ? `${order.projectCode}${order.projectName ? ` · ${order.projectName}` : ''}`
        : null,
      banner: BANNER[order.status] ?? null,
      vendor: {
        name: vendor.name,
        gstin: vendor.gstin,
        contact: joined([
          vendor.contactName,
          vendor.phoneE164 && formatPhone(vendor.phoneE164),
          vendor.email,
        ]),
        address: vendor.address,
      },
      lines: order.lines.map((line, index) => ({
        index: index + 1,
        description: line.description,
        code:
          (line.productId ? codes.get(line.productId) : null) ??
          (line.category ? byKind[line.category] : null) ??
          '',
        quantity: amount(line.quantity, line.unit),
        rate: formatInr(line.ratePaise),
        gst: `${line.taxRateBp / 100}%`,
        amount: formatInr(purchaseLineAmount(line)),
      })),
      subtotal: formatInr(order.subtotalPaise),
      tax: formatInr(order.taxPaise),
      total: formatInr(order.totalPaise),
      totalInWords: amountInWords(order.totalPaise),
      notes: order.notes,
      terms: [
        `Quote order ${order.number} on your tax invoice and delivery challan.`,
        `We pay within ${vendor.paymentTermsDays} days of receiving the goods, against your GST invoice.`,
        ...(order.lines.some((line) => line.serialised)
          ? ['Send the serial number of every panel, inverter and battery with the goods.']
          : []),
        'Supply only what this order lists. We note short or damaged goods on our goods receipt.',
      ],
    };
    poTemplate ??= engine.compile(assetText('purchase-order', 'purchase-order.hbs'));
    const html = poTemplate(view).replace(
      '</head>',
      `${this.style('purchase-order', 'purchase-order.css')}</head>`,
    );
    const content = await this.renderer.render(html, {
      footer: `${company.legalName} · Purchase order ${order.number}`,
    });
    return { fileName: fileName(order.number), content };
  }

  async deliveryChallan(id: string): Promise<PdfFile> {
    const [dispatch] = await dispatchList(this.db, eq(dispatches.id, id));
    if (!dispatch) throw notFound('That delivery challan');
    const [site] = await this.db
      .select({
        customer: customers.name,
        phone: customers.phoneE164,
        property: properties,
        store: stockLocations,
      })
      .from(dispatches)
      .innerJoin(projects, eq(projects.id, dispatches.projectId))
      .innerJoin(customers, eq(customers.id, projects.customerId))
      .innerJoin(properties, eq(properties.id, projects.propertyId))
      .innerJoin(stockLocations, eq(stockLocations.id, dispatches.locationId))
      .where(eq(dispatches.id, id))
      .limit(1);
    if (!site) throw notFound('That delivery challan');
    const company = await this.catalog.company();
    const view = {
      ...(await this.letterhead(company)),
      number: dispatch.number,
      date: dayOf(dispatch.dispatchedOn),
      project: dispatch.projectCode,
      from: { name: dispatch.locationName, ...storeFrom(site.store, company.fullAddress) },
      site: {
        customer: site.customer,
        phone: formatPhone(site.phone),
        address: joined([
          site.property.addressLine,
          site.property.city,
          site.property.district,
          site.property.state,
        ]),
      },
      transport: transportRows(dispatch),
      lines: dispatch.lines.map((line, index) => ({
        index: index + 1,
        name: line.name,
        quantity: amount(line.quantity, line.unit),
        serials: line.serials.join(', '),
      })),
      notes: dispatch.notes,
      by: dispatch.by,
    };
    dcTemplate ??= engine.compile(assetText('delivery-challan', 'delivery-challan.hbs'));
    const html = dcTemplate(view).replace(
      '</head>',
      `${this.style('delivery-challan', 'delivery-challan.css')}</head>`,
    );
    const content = await this.renderer.render(html, {
      footer: `${company.legalName} · Delivery challan ${dispatch.number}`,
    });
    return { fileName: fileName(dispatch.number), content };
  }

  /** The product's own HSN/SAC code, by product. */
  private async productCodes(ids: readonly (string | null)[]): Promise<Map<string, string>> {
    const wanted = ids.filter((id): id is string => id !== null);
    if (wanted.length === 0) return new Map();
    const rows = await this.db
      .select({ id: products.id, code: products.hsnSac })
      .from(products)
      .where(inArray(products.id, wanted));
    return new Map(
      rows.flatMap((row) => {
        const code = row.code?.trim();
        return code ? [[row.id, code] as const] : [];
      }),
    );
  }

  private async letterhead(company: Company) {
    const images = await this.assets.dataUris();
    return {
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
      // The logo, signature and stamp uploaded in Settings → Company, as on the quotation.
      logo: images.logo ?? logoDataUri(),
      stamp: images.signature ?? images.stamp ?? stampDataUri(),
    };
  }

  private style(folder: string, file: string): string {
    return `<style>${brandFontCss()}\n${assetText('quotation', 'quotation.css')}\n${assetText('work-order', 'work-order.css')}\n${assetText(folder, file)}</style>`;
  }
}

/** Vehicle, driver and the crew who took the goods: only the rows the store filled in. */
function transportRows(dispatch: Dispatch): { label: string; value: string }[] | null {
  const rows = [
    { label: 'Vehicle', value: dispatch.vehicle },
    {
      label: 'Driver',
      value: joined([
        dispatch.driverName,
        dispatch.driverPhone && formatPhone(dispatch.driverPhone),
      ]),
    },
    { label: 'Handed to crew', value: dispatch.contractor?.name ?? null },
  ].filter((row): row is { label: string; value: string } => Boolean(row.value));
  return rows.length > 0 ? rows : null;
}
