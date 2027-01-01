import { Controller } from '@nestjs/common';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import { type Actor, assertCan } from '../../common/auth/actor';
import { CurrentActor } from '../../common/auth/auth.decorators';
import { apiContract } from '../../contract';
import { CatalogService } from './catalog.service';
import { CatalogAdminService } from './catalog-admin.service';
import { ProductAdminService } from './product-admin.service';
import { productsFor } from './product-cost';
import { StructurePhotosService } from './structure-photos.service';
import { SubsidyImpactService } from './subsidy-impact.service';
import { SubsidyRulesService } from './subsidy-rules.service';

@Controller()
export class CatalogController {
  constructor(
    private readonly catalog: CatalogService,
    private readonly admin: CatalogAdminService,
    private readonly products: ProductAdminService,
    private readonly photos: StructurePhotosService,
    private readonly subsidy: SubsidyRulesService,
    private readonly impact: SubsidyImpactService,
  ) {}

  @TsRestHandler(apiContract.catalog)
  handler(@CurrentActor() actor: Actor) {
    return tsRestHandler(apiContract.catalog, {
      listProducts: async ({ query }) => {
        if (query.includeInactive) {
          assertCan(actor, 'settings.manage');
          return { status: 200, body: await this.products.allProducts() };
        }
        const products = await this.catalog.products(query.category);
        return { status: 200, body: productsFor(actor, products) };
      },
      createProduct: async ({ body }) => {
        assertCan(actor, 'settings.manage');
        return { status: 201, body: await this.products.createProduct(actor, body) };
      },
      updateProduct: async ({ params, body }) => {
        assertCan(actor, 'settings.manage');
        return { status: 200, body: await this.products.updateProduct(actor, params.id, body) };
      },
      listDiscoms: async () => ({ status: 200, body: await this.catalog.discoms() }),
      createDiscom: async ({ body }) => {
        assertCan(actor, 'settings.manage');
        return { status: 201, body: await this.admin.createDiscom(actor, body) };
      },
      updateDiscom: async ({ params, body }) => {
        assertCan(actor, 'settings.manage');
        return { status: 200, body: await this.admin.updateDiscom(actor, params.id, body) };
      },
      listStructureKinds: async () => ({
        status: 200,
        body: await this.photos.kinds(),
      }),
      getRateCard: async () => {
        // It holds every cost and the margins, so only the people who set them read it.
        assertCan(actor, 'settings.manage');
        return { status: 200, body: await this.admin.rateCard() };
      },
      updateRateCard: async ({ body, query }) => {
        assertCan(actor, 'settings.manage');
        return {
          status: 200,
          body: await this.admin.updateRateCard(actor, body, query.cardVersion),
        };
      },
      listSubsidyRules: async () => ({ status: 200, body: await this.subsidy.list() }),
      createSubsidyRule: async ({ body }) => {
        assertCan(actor, 'subsidy.manage');
        return { status: 201, body: await this.subsidy.create(actor, body) };
      },
      updateSubsidyRule: async ({ params, body }) => {
        assertCan(actor, 'subsidy.manage');
        return { status: 200, body: await this.subsidy.update(actor, params.id, body) };
      },
      deleteSubsidyRule: async ({ params }) => {
        assertCan(actor, 'subsidy.manage');
        await this.subsidy.remove(actor, params.id);
        return { status: 204, body: undefined };
      },
      subsidyRuleImpact: async ({ query }) => {
        assertCan(actor, 'subsidy.manage', 'settings.manage');
        return { status: 200, body: await this.impact.impact(query.asOf) };
      },
      getCompany: async () => ({ status: 200, body: await this.catalog.company() }),
      updateCompany: async ({ body }) => {
        assertCan(actor, 'settings.manage');
        return { status: 200, body: await this.catalog.updateCompany(actor, body) };
      },
    });
  }
}
