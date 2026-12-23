import { Controller, Inject, Logger } from '@nestjs/common';
import { companyProfile } from '@oneohm/database';
import { geoPoint } from '@oneohm/domain';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import type { Actor } from '../../common/auth/actor';
import { CurrentActor } from '../../common/auth/auth.decorators';
import { forbidden } from '../../common/http/errors';
import { DATABASE, type Database, ENVIRONMENT } from '../../config/core.module';
import type { Environment } from '../../config/environment';
import { apiContract } from '../../contract';
import { type AddressSearch, createAddressSearch } from './address-search';

/** The browser key: its own key first, then the shared one, else none. */
export function browserKeyFrom(
  env: Pick<Environment, 'GOOGLE_MAPS_BROWSER_KEY' | 'GOOGLE_MAPS_API_KEY'>,
): string | null {
  return env.GOOGLE_MAPS_BROWSER_KEY ?? env.GOOGLE_MAPS_API_KEY ?? null;
}

/** Staff get the key and the Map ID; every other kind of person is refused. */
export function mapsConfigFor(
  actor: Pick<Actor, 'kind'>,
  env: Pick<Environment, 'GOOGLE_MAPS_BROWSER_KEY' | 'GOOGLE_MAPS_API_KEY' | 'GOOGLE_MAPS_MAP_ID'>,
): { browserKey: string | null; mapId: string | null } {
  if (actor.kind !== 'staff') throw forbidden();
  return { browserKey: browserKeyFrom(env), mapId: env.GOOGLE_MAPS_MAP_ID ?? null };
}

/** Map settings and address search for signed-in staff. Customers and partners get nothing. */
@Controller()
export class MapsController {
  private readonly logger = new Logger('Maps');
  private readonly addresses: AddressSearch;

  constructor(
    @Inject(ENVIRONMENT) private readonly env: Environment,
    @Inject(DATABASE) private readonly db: Database,
  ) {
    this.addresses = createAddressSearch(
      { server: env.GOOGLE_MAPS_SERVER_KEY, shared: env.GOOGLE_MAPS_API_KEY },
      fetch,
      (what) => this.logger.warn(what),
    );
  }

  @TsRestHandler(apiContract.maps)
  handler(@CurrentActor() actor: Actor) {
    return tsRestHandler(apiContract.maps, {
      config: async () => {
        return { status: 200, body: mapsConfigFor(actor, this.env) };
      },
      searchAddress: async ({ body }) => {
        if (actor.kind !== 'staff') throw forbidden();
        const found = await this.addresses.suggest(body.q, body.session, await this.base());
        return { status: 200, body: { available: found !== null, suggestions: found ?? [] } };
      },
      pickAddress: async ({ params, query }) => {
        if (actor.kind !== 'staff') throw forbidden();
        return {
          status: 200,
          body: { place: await this.addresses.place(params.placeId, query.session) },
        };
      },
    });
  }

  private async base() {
    const [company] = await this.db
      .select({ latitude: companyProfile.baseLatitude, longitude: companyProfile.baseLongitude })
      .from(companyProfile)
      .limit(1);
    return geoPoint(company?.latitude, company?.longitude);
  }
}
