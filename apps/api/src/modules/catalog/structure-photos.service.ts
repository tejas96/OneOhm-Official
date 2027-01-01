import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { documents } from '@oneohm/database';
import { COMPANY_ASSET_FILE_TYPES } from '@oneohm/domain';
import { and, asc, inArray, isNull } from 'drizzle-orm';
import { recordAudit } from '../../common/audit';
import { type Actor, assertCan } from '../../common/auth/actor';
import { notFound } from '../../common/http/errors';
import { DATABASE, type Database } from '../../config/core.module';
import { toAttachment } from '../documents/document-read';
import { ObjectStorageService } from '../documents/object-storage.service';
import { checkFile, type IncomingFile } from '../documents/upload-file';
import { CatalogAdminService } from './catalog-admin.service';
import { structureKindViews, structurePhotoCategory } from './structure-kinds';

@Injectable()
export class StructurePhotosService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly storage: ObjectStorageService,
    private readonly admin: CatalogAdminService,
  ) {}

  async kinds() {
    const { rates } = await this.admin.rateCard();
    const rows = await this.db
      .select()
      .from(documents)
      .where(
        and(
          inArray(documents.category, Object.keys(rates.sites).map(structurePhotoCategory)),
          inArray(documents.contentType, [...COMPANY_ASSET_FILE_TYPES]),
          isNull(documents.removedAt),
          isNull(documents.replacedAt),
        ),
      )
      .orderBy(asc(documents.createdAt), asc(documents.id));
    return structureKindViews(
      rates,
      rows.map((row) => ({ category: row.category, photo: toAttachment(row) })),
    );
  }

  async upload(actor: Actor, key: string, file: IncomingFile | undefined) {
    assertCan(actor, 'settings.manage');
    const { rates } = await this.admin.rateCard();
    if (!Object.hasOwn(rates.sites, key)) throw notFound('That mounting structure');
    const checked = checkFile(file, COMPANY_ASSET_FILE_TYPES);
    const storageKey = `catalog/structures/${key}/${randomUUID()}/${checked.keyName}`;
    await this.storage.put(storageKey, checked.buffer, checked.contentType);
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .insert(documents)
        .values({
          category: structurePhotoCategory(key),
          source: 'upload',
          checkedAt: new Date(),
          name: checked.name,
          storageKey,
          contentType: checked.contentType,
          sizeBytes: checked.buffer.length,
          uploadedByUserId: actor.userId,
        })
        .returning();
      if (!row) throw new Error('Document insert returned nothing.');
      await recordAudit(tx, actor.userId, 'structure.photo_uploaded', 'document', row.id, { key });
      return toAttachment(row);
    });
  }
}
