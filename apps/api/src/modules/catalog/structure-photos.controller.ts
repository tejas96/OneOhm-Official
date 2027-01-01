import { Controller, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { MAX_UPLOAD_BYTES } from '@oneohm/domain';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import type { Actor } from '../../common/auth/actor';
import { CurrentActor } from '../../common/auth/auth.decorators';
import { apiContract } from '../../contract';
import type { IncomingFile } from '../documents/upload-file';
import { StructurePhotosService } from './structure-photos.service';

const route = apiContract.structurePhotos.uploadStructurePhoto;

@Controller()
export class StructurePhotosController {
  constructor(private readonly photos: StructurePhotosService) {}

  @TsRestHandler(route)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 } }))
  upload(@CurrentActor() actor: Actor, @UploadedFile() file: IncomingFile | undefined) {
    return tsRestHandler(route, async ({ params }) => ({
      status: 201,
      body: await this.photos.upload(actor, params.key, file),
    }));
  }
}
