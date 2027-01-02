import { Controller, Inject } from '@nestjs/common';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import type { Actor } from '../../common/auth/actor';
import { CurrentActor } from '../../common/auth/auth.decorators';
import { DATABASE, type Database } from '../../config/core.module';
import { apiContract } from '../../contract';
import { listGuides, openGuide } from './guide-read';
import { createGuide, saveProgress, setGuideStatus, updateGuide } from './guide-write';
import { readHome } from './home.read';
import { closeRequest, openRequests, requestGuide } from './requests';

const contract = apiContract.knowledge;
const routes = {
  home: contract.home,
  guides: contract.guides,
  guide: contract.guide,
  createGuide: contract.createGuide,
  updateGuide: contract.updateGuide,
  setGuideStatus: contract.setGuideStatus,
  saveProgress: contract.saveProgress,
  requestGuide: contract.requestGuide,
  requests: contract.requests,
  closeRequest: contract.closeRequest,
};

/** Guides, their readers' progress, and requests for missing guides. */
@Controller()
export class KnowledgeController {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  @TsRestHandler(routes)
  handler(@CurrentActor() actor: Actor) {
    return tsRestHandler(routes, {
      home: async () => ({ status: 200, body: await readHome(this.db, actor) }),
      guides: async ({ query }) => ({
        status: 200,
        body: await listGuides(this.db, actor, query),
      }),
      guide: async ({ params }) => ({
        status: 200,
        body: await openGuide(this.db, actor, params.id),
      }),
      createGuide: async ({ body }) => ({
        status: 201,
        body: await createGuide(this.db, actor, body),
      }),
      updateGuide: async ({ params, body }) => ({
        status: 200,
        body: await updateGuide(this.db, actor, params.id, body),
      }),
      setGuideStatus: async ({ params, body }) => ({
        status: 200,
        body: await setGuideStatus(this.db, actor, params.id, body),
      }),
      saveProgress: async ({ params, body }) => {
        await saveProgress(this.db, actor, params.id, body);
        return { status: 204, body: undefined };
      },
      requestGuide: async ({ body }) => ({
        status: 201,
        body: await requestGuide(this.db, actor, body.text),
      }),
      requests: async () => ({ status: 200, body: await openRequests(this.db, actor) }),
      closeRequest: async ({ params }) => {
        await closeRequest(this.db, actor, params.id);
        return { status: 204, body: undefined };
      },
    });
  }
}
