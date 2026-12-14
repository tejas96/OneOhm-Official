import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { type DatabaseExecutor, documents, users } from '@oneohm/database';
import {
  megabytes,
  PROFILE_PHOTO_CATEGORY,
  PROFILE_PHOTO_FILE_TYPES,
  PROFILE_PHOTO_MAX_BYTES,
} from '@oneohm/domain';
import { eq } from 'drizzle-orm';
import { recordAudit } from '../../../common/audit';
import type { Actor } from '../../../common/auth/actor';
import { forbidden, invalid, notFound } from '../../../common/http/errors';
import { photoUrlOf } from '../../../common/photo-url';
import { DATABASE, type Database } from '../../../config/core.module';
import { ObjectStorageService } from '../../documents/object-storage.service';
import { checkFile, type IncomingFile } from '../../documents/upload-file';

/**
 * A person's profile photo (spec 2026-12-07): a document in the private bucket under the
 * person's folder, shown through its small preview. HR changes anyone's; each person their
 * own. A replaced or removed photo stays in the audit trail.
 */
@Injectable()
export class PersonPhotoService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly storage: ObjectStorageService,
  ) {}

  async upload(
    actor: Actor,
    userId: string,
    file: IncomingFile | undefined,
  ): Promise<{ photoUrl: string | null }> {
    const person = await this.person(actor, userId);
    const checked = checkFile(file, PROFILE_PHOTO_FILE_TYPES, `${person.fullName} photo`);
    if (checked.buffer.length > PROFILE_PHOTO_MAX_BYTES)
      throw invalid(`Use a photo up to ${megabytes(PROFILE_PHOTO_MAX_BYTES)}.`, {
        file: 'Too large.',
      });
    const storageKey = `people/${userId}/photo/${randomUUID()}/${checked.keyName}`;
    await this.storage.put(storageKey, checked.buffer, checked.contentType);
    const id = await this.db.transaction(async (tx) => {
      const previous = await this.current(tx, userId);
      const [row] = await tx
        .insert(documents)
        .values({
          category: PROFILE_PHOTO_CATEGORY,
          source: 'upload',
          checkedAt: new Date(),
          name: checked.name,
          storageKey,
          contentType: checked.contentType,
          sizeBytes: checked.buffer.length,
          replacesDocumentId: previous,
          uploadedByUserId: actor.userId,
        })
        .returning({ id: documents.id });
      if (!row) throw new Error('Document insert returned nothing');
      if (previous)
        await tx
          .update(documents)
          .set({ replacedAt: new Date(), replacedByUserId: actor.userId })
          .where(eq(documents.id, previous));
      await tx
        .update(users)
        .set({ avatarDocumentId: row.id, updatedAt: new Date() })
        .where(eq(users.id, userId));
      await recordAudit(tx, actor.userId, 'person.photo_uploaded', 'user', userId, {
        documentId: row.id,
        replaced: previous,
      });
      return row.id;
    });
    return { photoUrl: photoUrlOf(id) };
  }

  async remove(actor: Actor, userId: string): Promise<{ photoUrl: string | null }> {
    await this.person(actor, userId);
    await this.db.transaction(async (tx) => {
      const previous = await this.current(tx, userId);
      if (!previous) return;
      await tx
        .update(documents)
        .set({ removedAt: new Date(), removedByUserId: actor.userId })
        .where(eq(documents.id, previous));
      await tx
        .update(users)
        .set({ avatarDocumentId: null, updatedAt: new Date() })
        .where(eq(users.id, userId));
      await recordAudit(tx, actor.userId, 'person.photo_removed', 'user', userId, {
        documentId: previous,
      });
    });
    return { photoUrl: null };
  }

  private async current(db: DatabaseExecutor, userId: string): Promise<string | null> {
    const [row] = await db
      .select({ avatar: users.avatarDocumentId })
      .from(users)
      .where(eq(users.id, userId))
      .for('update');
    return row?.avatar ?? null;
  }

  /** HR (people.manage) changes anyone's photo; everyone else only their own. */
  private async person(actor: Actor, userId: string) {
    if (actor.userId !== userId && !actor.capabilities.has('people.manage')) throw forbidden();
    const [person] = await this.db
      .select({ fullName: users.fullName })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (!person) throw notFound('That person');
    return person;
  }
}
