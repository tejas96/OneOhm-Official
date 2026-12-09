import type { PropertyInput } from '@oneohm/api-contracts';
import { type Database, type DatabaseExecutor, properties } from '@oneohm/database';
import { eq } from 'drizzle-orm';
import { recordAudit } from '../../common/audit';
import { type Actor, can } from '../../common/auth/actor';
import { definedOnly, type Patch } from '../../common/patch';
import { nextSiteOffice } from '../../common/read-models/site-office';
import { webLocation } from './site-location';
import { assertConsumerNumberFree, assertLabelFree, freeLabel, savingSite } from './site-rules';

/** Staff who may see customers are told whose site already has a consumer number. */
export const reveals = (actor: Actor) => actor.kind === 'staff' && can(actor, 'customers.view');

/** A site typed while converting a lead; a name already taken is numbered ("Home 2"). */
export async function insertLeadSite(
  tx: DatabaseExecutor,
  actor: Actor,
  customerId: string,
  input: PropertyInput,
  /** The lead's own pin, used when the form sent no point. */
  leadPin?: { latitude: number | null; longitude: number | null },
): Promise<string> {
  await assertConsumerNumberFree(tx, input.consumerNumber, {
    field: 'property.consumerNumber',
    reveal: reveals(actor),
  });
  const label = await freeLabel(tx, customerId, input.label);
  const { locationSource, ...typed } = input;
  const hasPoint = input.latitude != null && input.longitude != null;
  const fromLead =
    leadPin?.latitude != null &&
    leadPin.longitude != null &&
    (!hasPoint ||
      // The form opened on the lead's pin and the office left it as it was.
      (!locationSource &&
        input.latitude === leadPin.latitude &&
        input.longitude === leadPin.longitude));
  const fields = fromLead
    ? { ...typed, latitude: leadPin?.latitude, longitude: leadPin?.longitude }
    : typed;
  const located = webLocation(actor, null, fields, fromLead ? 'whatsapp_pin' : locationSource);
  const discomOfficeId = await nextSiteOffice(tx, null, input, 'property.discomOfficeId');
  const [created] = await tx
    .insert(properties)
    .values({
      customerId,
      ...fields,
      ...located?.fields,
      discomOfficeId: discomOfficeId ?? null,
      label,
      households: input.households ?? null,
    })
    .returning({ id: properties.id });
  if (!created) throw new Error('Property insert returned nothing.');
  if (located)
    await recordAudit(tx, actor.userId, 'property.located', 'property', created.id, located.audit);
  return created.id;
}

/** Another site added on the customer page: its own name and its own consumer number. */
export async function addSite(
  db: Database,
  actor: Actor,
  customerId: string,
  input: PropertyInput,
): Promise<string> {
  await assertLabelFree(db, customerId, input.label, { field: 'label' });
  await assertConsumerNumberFree(db, input.consumerNumber, {
    field: 'consumerNumber',
    reveal: reveals(actor),
  });
  const { locationSource, ...fields } = input;
  const located = webLocation(actor, null, input, locationSource);
  const discomOfficeId = (await nextSiteOffice(db, null, input)) ?? null;
  return savingSite('consumerNumber', () =>
    db.transaction(async (tx) => {
      const [created] = await tx
        .insert(properties)
        .values({
          customerId,
          ...fields,
          ...located?.fields,
          discomOfficeId,
          households: input.households ?? null,
        })
        .returning({ id: properties.id });
      if (!created) throw new Error('Property insert returned nothing.');
      await recordAudit(tx, actor.userId, 'property.created', 'property', created.id, {
        customerId,
        label: input.label,
        consumerNumber: input.consumerNumber ?? null,
      });
      if (located)
        await recordAudit(
          tx,
          actor.userId,
          'property.located',
          'property',
          created.id,
          located.audit,
        );
      return created.id;
    }),
  );
}

/** A correction to a site, held to the same rules as adding one. */
export async function editSite(
  db: Database,
  actor: Actor,
  current: typeof properties.$inferSelect,
  patch: Patch<PropertyInput>,
): Promise<void> {
  if (patch.label !== undefined) {
    await assertLabelFree(db, current.customerId, patch.label, {
      exceptPropertyId: current.id,
      field: 'label',
    });
  }
  await assertConsumerNumberFree(db, patch.consumerNumber, {
    exceptPropertyId: current.id,
    field: 'consumerNumber',
    reveal: reveals(actor),
  });
  const { locationSource, ...fields } = patch;
  const located = webLocation(actor, current, patch, locationSource);
  const discomOfficeId = await nextSiteOffice(db, current, patch);
  await savingSite('consumerNumber', () =>
    db
      .update(properties)
      .set({
        ...definedOnly({ ...fields, discomOfficeId }),
        ...located?.fields,
        updatedAt: new Date(),
      })
      .where(eq(properties.id, current.id)),
  );
  await recordAudit(db, actor.userId, 'property.updated', 'property', current.id, patch);
  if (located)
    await recordAudit(db, actor.userId, 'property.located', 'property', current.id, located.audit);
}
