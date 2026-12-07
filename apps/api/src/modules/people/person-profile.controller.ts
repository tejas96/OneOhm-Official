import { Controller, Inject, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { PROFILE_PHOTO_MAX_BYTES } from '@oneohm/domain';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import { type Actor, assertCan } from '../../common/auth/actor';
import { CurrentActor } from '../../common/auth/auth.decorators';
import { forbidden } from '../../common/http/errors';
import { DATABASE, type Database } from '../../config/core.module';
import { apiContract } from '../../contract';
import type { IncomingFile } from '../documents/upload-file';
import { PersonIdentityService } from './identity/person-identity.service';
import { PersonPhotoService } from './photo/person-photo.service';
import { readCelebrations } from './profile/celebrations';

const routes = {
  getPersonIdentity: apiContract.people.getPersonIdentity,
  revealPersonIdentity: apiContract.people.revealPersonIdentity,
  updatePersonIdentity: apiContract.people.updatePersonIdentity,
  removePersonPhoto: apiContract.people.removePersonPhoto,
  listCelebrations: apiContract.people.listCelebrations,
};

/** Staff profile fields (spec 2026-12-07): identity and bank, the photo, the Today card. */
@Controller()
export class PersonProfileController {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly identity: PersonIdentityService,
    private readonly photos: PersonPhotoService,
  ) {}

  @TsRestHandler(routes)
  handler(@CurrentActor() actor: Actor) {
    return tsRestHandler(routes, {
      // Who may see is checked in the service: people.identity, and the Super Admin for past members.
      getPersonIdentity: async ({ params }) => ({
        status: 200,
        body: await this.identity.view(actor, params.id),
      }),
      revealPersonIdentity: async ({ params }) => ({
        status: 200,
        body: await this.identity.reveal(actor, params.id),
      }),
      updatePersonIdentity: async ({ params, body }) => ({
        status: 200,
        body: await this.identity.update(actor, params.id, body),
      }),
      removePersonPhoto: async ({ params }) => ({
        status: 200,
        body: await this.photos.remove(actor, params.id),
      }),
      listCelebrations: async () => {
        // The team's own card: staff only, never partners or resellers.
        if (actor.kind !== 'staff') throw forbidden();
        assertCan(actor, 'tasks.view_assigned', 'people.view', 'people.manage');
        return { status: 200, body: await readCelebrations(this.db) };
      },
    });
  }

  /** One photo held in memory; above 5 MB answers 413 before it is read fully. */
  @TsRestHandler(apiContract.people.uploadPersonPhoto)
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: PROFILE_PHOTO_MAX_BYTES, files: 1 } }),
  )
  upload(@CurrentActor() actor: Actor, @UploadedFile() file: IncomingFile | undefined) {
    return tsRestHandler(apiContract.people.uploadPersonPhoto, async ({ params }) => ({
      status: 201,
      body: await this.photos.upload(actor, params.id, file),
    }));
  }
}
