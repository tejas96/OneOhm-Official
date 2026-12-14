import { Controller } from '@nestjs/common';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import type { Actor } from '../../common/auth/actor';
import { CurrentActor } from '../../common/auth/auth.decorators';
import { apiContract } from '../../contract';
import { CustomerAadhaarService } from './customer-aadhaar.service';

@Controller()
export class CustomerAadhaarController {
  constructor(private readonly aadhaar: CustomerAadhaarService) {}

  @TsRestHandler(apiContract.customerAadhaar)
  handler(@CurrentActor() actor: Actor) {
    return tsRestHandler(apiContract.customerAadhaar, {
      revealCustomerAadhaar: async ({ params }) => ({
        status: 200,
        body: await this.aadhaar.reveal(actor, params.id),
      }),
    });
  }
}
