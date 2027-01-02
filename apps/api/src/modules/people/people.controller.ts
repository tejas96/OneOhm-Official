import { Controller, Inject } from '@nestjs/common';
import { CAPABILITIES } from '@oneohm/domain';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import { type Actor, assertCan } from '../../common/auth/actor';
import { CurrentActor } from '../../common/auth/auth.decorators';
import { DATABASE, type Database } from '../../config/core.module';
import { apiContract } from '../../contract';
import { baseSuggestion } from './base-suggestion';
import { DepartureService } from './departure/departure.service';
import { departureSummary } from './departure/departure-summary';
import { PeopleService } from './people.service';
import { PersonInvites } from './person-invite';
import { personFor } from './person-privacy';
import { RolesService } from './roles.service';

/** The people routes; profile, identity and photo routes are in PersonProfileController. */
const {
  getPersonIdentity: _identity,
  revealPersonIdentity: _reveal,
  updatePersonIdentity: _updateIdentity,
  uploadPersonPhoto: _upload,
  removePersonPhoto: _remove,
  listCelebrations: _celebrations,
  ...routes
} = apiContract.people;

@Controller()
export class PeopleController {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly people: PeopleService,
    private readonly roles: RolesService,
    private readonly invites: PersonInvites,
    private readonly departures: DepartureService,
  ) {}

  @TsRestHandler(routes)
  handler(@CurrentActor() actor: Actor) {
    return tsRestHandler(routes, {
      listPeople: async ({ query }) => {
        assertCan(actor, 'people.view', 'people.manage', 'tasks.assign', 'projects.manage');
        const people = await this.people.list({ nearProjectId: query.nearProjectId });
        return { status: 200, body: people.map((person) => personFor(actor, person)) };
      },
      createPerson: async ({ body }) => {
        assertCan(actor, 'people.manage');
        return { status: 201, body: personFor(actor, await this.people.create(actor, body)) };
      },
      updatePerson: async ({ params, body }) => {
        // Which roles may change is checked in the service: rolesOutOfReach.
        assertCan(actor, 'people.manage');
        return {
          status: 200,
          body: personFor(actor, await this.people.update(actor, params.id, body)),
        };
      },
      getBaseSuggestion: async ({ params }) => {
        assertCan(actor, 'people.manage');
        return { status: 200, body: await baseSuggestion(this.db, params.id) };
      },
      invitePerson: async ({ params }) => {
        assertCan(actor, 'people.manage');
        return { status: 202, body: personFor(actor, await this.invites.resend(actor, params.id)) };
      },
      releasePhone: async ({ params }) => {
        assertCan(actor, 'people.manage');
        return {
          status: 200,
          body: personFor(actor, await this.invites.releasePhone(actor, params.id)),
        };
      },
      getDeparture: async ({ params }) => {
        // Finance settles what a past member is still owed from the same summary.
        assertCan(actor, 'people.manage', 'finance.record_payments');
        return { status: 200, body: await departureSummary(this.db, params.id) };
      },
      removePerson: async ({ params, body }) => {
        assertCan(actor, 'people.manage');
        return {
          status: 200,
          body: personFor(actor, await this.departures.remove(actor, params.id, body)),
        };
      },
      rejoinPerson: async ({ params }) => {
        assertCan(actor, 'people.manage');
        return {
          status: 200,
          body: personFor(actor, await this.departures.rejoin(actor, params.id)),
        };
      },
      listRoles: async () => {
        // Who writes guides picks the roles that see one.
        assertCan(actor, 'people.view', 'people.manage', 'roles.manage', 'knowledge.manage');
        return { status: 200, body: await this.roles.list() };
      },
      createRole: async ({ body }) => {
        assertCan(actor, 'roles.manage');
        return { status: 201, body: await this.roles.create(actor, body) };
      },
      updateRole: async ({ params, body }) => {
        assertCan(actor, 'roles.manage');
        return { status: 200, body: await this.roles.update(actor, params.id, body) };
      },
      listCapabilities: async () => ({ status: 200, body: [...CAPABILITIES] }),
    });
  }
}
