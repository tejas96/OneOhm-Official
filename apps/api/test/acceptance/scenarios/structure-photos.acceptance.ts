import type { Attachment, StructureKindView } from '@oneohm/api-contracts';
import { describe, expect, it } from 'vitest';
import { fileForm } from '../support/files';
import { Session } from '../support/http';
import { STAFF } from '../support/team';

describe('Mounting structure reference photos', () => {
  it('lists only the selected kind’s current images without changing the rate card', async () => {
    const admin = await Session.admin();
    const sales = await Session.code(STAFF.sales.phone);
    const kinds = () => sales.get<StructureKindView[]>('/structure-kinds');
    const [first, second] = await kinds();
    if (!first || !second) throw new Error('Expected two seeded structures');
    const photos = async (key: string) =>
      (await kinds()).find((kind) => kind.key === key)?.photos?.map((photo) => photo.id) ?? [];
    const path = `/structure-kinds/${first.key}/photos`;
    const version = async () =>
      (await admin.get<{ version: number }>('/settings/rate-card')).version;
    const before = await version();
    const add = async () => admin.post<Attachment>(path, await fileForm('photo', {}));
    const one = await add();
    const two = await add();
    expect(await photos(first.key)).toEqual([one.id, two.id]);
    expect(await photos(second.key)).toEqual([]);
    const thumbnail = await sales.download(`/documents/${one.id}/thumbnail`);
    expect(thumbnail.status).toBe(200);
    expect(thumbnail.type).toContain('image/');
    expect((await sales.raw('POST', path, await fileForm('photo', {}))).status).toBe(403);
    expect((await sales.raw('DELETE', `/documents/${one.id}`)).status).toBe(403);
    expect((await admin.raw('DELETE', `/documents/${one.id}`)).status).toBe(204);
    expect(await photos(first.key)).toEqual([two.id]);
    expect((await admin.raw('DELETE', `/documents/${two.id}`)).status).toBe(204);
    expect(await photos(first.key)).toEqual([]);
    expect(await version()).toBe(before);
    expect((await admin.raw('POST', path, await fileForm('document', {}))).status).toBe(400);
    expect(
      (
        await admin.raw(
          'POST',
          '/structure-kinds/missing_test_kind/photos',
          await fileForm('photo', {}),
        )
      ).status,
    ).toBe(404);
  });
});
