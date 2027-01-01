import { initContract } from '@ts-rest/core';
import { z } from 'zod';
import { attachmentSchema } from '../schemas/document.schema';
import { structureTypeSchema } from '../schemas/quotation.schema';

const c = initContract();

export const structurePhotosContract = c.router({
  uploadStructurePhoto: {
    method: 'POST',
    path: '/structure-kinds/:key/photos',
    pathParams: z.object({ key: structureTypeSchema }),
    contentType: 'multipart/form-data',
    body: c.type<FormData>(),
    responses: { 201: attachmentSchema },
    summary: 'Add a reference photo to a mounting structure in Settings.',
  },
});
