import { type DatabaseExecutor, notify, notifyHolders } from '@oneohm/database';

/**
 * Tells the service desk, and the owner picked for it, about a new service request. The
 * person who logged it (QA F1) is not told about their own request.
 */
export async function announceServiceRequest(
  db: DatabaseExecutor,
  created: { readonly id: string; readonly assigneeUserId: string | null },
  request: { readonly projectId: string | null; readonly description: string },
  loggedByUserId: string | null = null,
): Promise<void> {
  const notice = {
    kind: 'service_request',
    title: 'New service request',
    body: request.description.slice(0, 140),
    subject: {
      type: 'service_request' as const,
      id: created.id,
      projectId: request.projectId,
    },
    dedupeKey: `service_request:${created.id}`,
  };
  await notifyHolders(db, 'service.manage', notice, loggedByUserId);
  if (created.assigneeUserId && created.assigneeUserId !== loggedByUserId)
    await notify(
      db,
      { userId: created.assigneeUserId },
      { ...notice, dedupeKey: `${notice.dedupeKey}:${created.assigneeUserId}` },
    );
}
