import { Controller } from '@nestjs/common';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import type { Actor } from '../../common/auth/actor';
import { CurrentActor } from '../../common/auth/auth.decorators';
import { apiContract } from '../../contract';
import { DiscomOfficesService } from './discom-offices.service';

/** Settings → DISCOMs → Offices, and the office picker on a site (catalog spec §2). */
@Controller()
export class DiscomOfficesController {
  constructor(private readonly offices: DiscomOfficesService) {}

  @TsRestHandler(apiContract.discomOffices)
  handler(@CurrentActor() actor: Actor) {
    return tsRestHandler(apiContract.discomOffices, {
      listDiscomOffices: async ({ params, query }) => ({
        status: 200,
        body: await this.offices.list(actor, params.id, query.includeArchived ?? false),
      }),
      createDiscomOffice: async ({ params, body }) => ({
        status: 201,
        body: await this.offices.create(actor, params.id, body),
      }),
      updateDiscomOffice: async ({ params, body }) => ({
        status: 200,
        body: await this.offices.update(actor, params.id, body),
      }),
    });
  }
}
