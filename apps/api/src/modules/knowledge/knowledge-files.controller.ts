import {
  Controller,
  Inject,
  Req,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { MAX_KNOWLEDGE_BYTES } from '@oneohm/domain';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import type { Request } from 'express';
import type { Actor } from '../../common/auth/actor';
import { CurrentActor } from '../../common/auth/auth.decorators';
import { byteRange, contentDisposition } from '../../common/http/file-headers';
import { DATABASE, type Database } from '../../config/core.module';
import { apiContract } from '../../contract';
import { ObjectStorageService } from '../documents/object-storage.service';
import type { IncomingFile } from '../documents/upload-file';
import { addFile, listFiles, openFile, removeFile } from './files';
import { KnowledgeUploadGate } from './upload-gate';

const contract = apiContract.knowledge;
const routes = {
  files: contract.files,
  fileContent: contract.fileContent,
  removeFile: contract.removeFile,
};

/** Papers, pictures and videos of the Knowledge Centre. */
@Controller()
export class KnowledgeFilesController {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly storage: ObjectStorageService,
  ) {}

  @TsRestHandler(routes)
  handler(@CurrentActor() actor: Actor, @Req() request: Request) {
    return tsRestHandler(routes, {
      files: async ({ query }) => ({
        status: 200,
        body: await listFiles(this.db, actor, query),
      }),
      fileContent: async ({ params, query }) => {
        const range = byteRange(request.headers.range);
        const file = await openFile(this.db, this.storage, actor, params.id, range);
        const stream = new StreamableFile(file.body, {
          type: file.type,
          ...(file.length === undefined ? {} : { length: file.length }),
          disposition: contentDisposition(query.disposition, file.name),
        });
        // Players seek by asking for one part at a time. A file never changes under its id,
        // but who may open it can, so the browser keeps it only for a short while.
        request.res?.setHeader('Accept-Ranges', 'bytes');
        request.res?.setHeader('Cache-Control', 'private, max-age=300');
        if (file.contentRange) {
          request.res?.setHeader('Content-Range', file.contentRange);
          return { status: 206, body: stream as unknown as Blob };
        }
        return { status: 200, body: stream as unknown as Blob };
      },
      removeFile: async ({ params }) => {
        await removeFile(this.db, actor, params.id);
        return { status: 204, body: undefined };
      },
    });
  }

  @TsRestHandler(contract.uploadFile)
  @UseGuards(KnowledgeUploadGate)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_KNOWLEDGE_BYTES, files: 1 } }))
  upload(@CurrentActor() actor: Actor, @UploadedFile() file: IncomingFile | undefined) {
    return tsRestHandler(contract.uploadFile, async ({ body }) => ({
      status: 201,
      body: await addFile(this.db, this.storage, actor, file, body as unknown),
    }));
  }
}
