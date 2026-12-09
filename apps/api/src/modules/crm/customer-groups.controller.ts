import { Controller } from '@nestjs/common';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import type { Actor } from '../../common/auth/actor';
import { CurrentActor } from '../../common/auth/auth.decorators';
import { apiContract } from '../../contract';
import { CustomerGroupsService } from './customer-groups.service';

@Controller()
export class CustomerGroupsController {
  constructor(private readonly groups: CustomerGroupsService) {}

  @TsRestHandler(apiContract.customerGroups)
  handler(@CurrentActor() actor: Actor) {
    return tsRestHandler(apiContract.customerGroups, {
      listCustomerGroups: async () => ({ status: 200, body: await this.groups.list(actor) }),
      createCustomerGroup: async ({ body }) => ({
        status: 201,
        body: await this.groups.create(actor, body),
      }),
      updateCustomerGroup: async ({ params, body }) => ({
        status: 200,
        body: await this.groups.update(actor, params.id, body),
      }),
      mergeCustomerGroup: async ({ params, body }) => ({
        status: 200,
        body: await this.groups.merge(actor, params.id, body.intoId),
      }),
    });
  }
}
