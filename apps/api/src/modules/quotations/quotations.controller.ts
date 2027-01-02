import { Controller, Inject } from '@nestjs/common';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import { type Actor, assertCan } from '../../common/auth/actor';
import { CurrentActor } from '../../common/auth/auth.decorators';
import { DATABASE, type Database } from '../../config/core.module';
import { apiContract } from '../../contract';
import { CatalogService } from '../catalog/catalog.service';
import { assertMayQuote, assertSiteAccess } from '../crm/site-access';
import { keepHiddenCosts } from './hidden-costs';
import { assertQuotationAccess, detailFor, previewFor, quotationScope } from './quotation-access';
import { setQuotationNotes } from './quotation-notes';
import { QuotationPricingService } from './quotation-pricing.service';
import { QuotationsService } from './quotations.service';
import { assertWorthSelling } from './quote-checks';
import { siteDistance } from './site-distance';
import { setSubsidyClaimed } from './subsidy-claim';

@Controller()
export class QuotationsController {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly quotations: QuotationsService,
    private readonly pricing: QuotationPricingService,
    private readonly catalog: CatalogService,
  ) {}

  @TsRestHandler(apiContract.quotations)
  handler(@CurrentActor() actor: Actor) {
    return tsRestHandler(apiContract.quotations, {
      previewQuotation: async ({ body }) => {
        assertCan(actor, 'quotations.create');
        if (body.propertyId) await assertSiteAccess(this.db, actor, body.propertyId);
        // The same costs as saving uses: a gift in the price must not change it on save.
        const input = await keepHiddenCosts(this.db, actor, body);
        const { preview } = await this.pricing.price(input);
        assertWorthSelling(input, preview.totals);
        return { status: 200, body: previewFor(actor, preview) };
      },
      createQuotation: async ({ body }) => {
        assertCan(actor, 'quotations.create');
        await assertMayQuote(this.db, actor, body);
        const input = await keepHiddenCosts(this.db, actor, body);
        return { status: 201, body: detailFor(actor, await this.quotations.create(actor, input)) };
      },
      listQuotations: async ({ query }) => {
        assertCan(actor, 'quotations.view', 'quotations.create');
        return {
          status: 200,
          body: await this.quotations.list(query.status, quotationScope(actor)),
        };
      },
      getQuotation: async ({ params }) => {
        assertCan(actor, 'quotations.view', 'quotations.create');
        await assertQuotationAccess(this.db, actor, params.id);
        return { status: 200, body: detailFor(actor, await this.quotations.get(params.id)) };
      },
      approveDiscount: async ({ params }) => {
        assertCan(actor, 'quotations.approve_discount');
        return { status: 200, body: await this.quotations.approveDiscount(actor, params.id) };
      },
      sendQuotation: async ({ params, body }) => {
        assertCan(actor, 'quotations.create');
        await assertQuotationAccess(this.db, actor, params.id);
        return {
          status: 200,
          body: detailFor(actor, await this.quotations.send(actor, params.id, body?.whatChanged)),
        };
      },
      acceptQuotation: async ({ params }) => {
        assertCan(actor, 'quotations.create');
        await assertQuotationAccess(this.db, actor, params.id);
        return {
          status: 200,
          body: detailFor(actor, await this.quotations.accept(actor, params.id)),
        };
      },
      siteDistance: async ({ params }) => {
        assertCan(actor, 'quotations.create');
        await assertSiteAccess(this.db, actor, params.id);
        return { status: 200, body: await siteDistance(this.db, this.catalog, params.id) };
      },
      setSubsidyClaimed: async ({ params, body }) => {
        assertCan(actor, 'subsidy.manage', 'customers.manage');
        return {
          status: 200,
          body: await setSubsidyClaimed(this.db, actor, params.id, body.claimed),
        };
      },
      rejectQuotation: async ({ params, body }) => {
        assertCan(actor, 'quotations.create');
        await assertQuotationAccess(this.db, actor, params.id);
        const rejected = await this.quotations.reject(actor, params.id, body.reason);
        return { status: 200, body: detailFor(actor, rejected) };
      },
      setQuotationNotes: async ({ params, body }) => {
        assertCan(actor, 'quotations.create');
        await assertQuotationAccess(this.db, actor, params.id);
        const saved = await setQuotationNotes(this.db, actor, params.id, body.notes);
        return { status: 200, body: detailFor(actor, saved) };
      },
    });
  }
}
