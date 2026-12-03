import { type DatabaseExecutor, notifyHolders } from '@oneohm/database';
import { loadCalendar } from '../../common/calendar';
import { callPromise, callWhen } from './call-promise';
import { alertCall, openCallTask } from './call-task';
import { callerFor } from './care-person';

/**
 * A rating of 1 or 2 stars, from WhatsApp or the app: the person who looks after the customer is
 * alerted and a call task is made with a promised time (redesign §13). Once per `key`. Returns who
 * calls and when, in the language being spoken.
 */
export async function lowRatingFollowUp(
  tx: DatabaseExecutor,
  given: {
    readonly customerId: string;
    readonly customerName: string;
    readonly phone: string;
    readonly projectId: string | null;
    readonly assignee: string | null;
    readonly label: string;
    readonly stars: number;
    readonly key: string;
    readonly timeZone: string;
    /** A problem's rating: the service desk is told too (redesign §13). */
    readonly desk?: boolean;
    /** What the customer wrote, shown in the alert so nobody needs a second one. */
    readonly comment?: string | null;
  },
): Promise<{ readonly name: string | null; readonly when: string }> {
  const person = await callerFor(tx, {
    assignee: given.assignee,
    projectId: given.projectId,
    phone: given.phone,
  });
  const promise = callPromise(new Date(), await loadCalendar(tx, given.timeZone));
  await openCallTask(tx, {
    customerId: given.customerId,
    projectId: given.projectId,
    owner: person.id,
    title: `Call ${given.customerName}: rated ${given.label} ${given.stars}/5`,
    reason: 'low_rating',
    once: `call:${given.key}`,
    promise,
  });
  await alertCall(tx, {
    owner: person.id,
    projectId: given.projectId,
    title: `Low rating: ${given.customerName} gave ${given.label} ${given.stars}/5`,
    body: `${given.comment ? `“${given.comment}” ` : ''}Please call them ${callWhen(promise)}.`,
    key: given.key.startsWith('rating_low:') ? given.key : `rating_low:${given.key}`,
  });
  if (given.desk && person.id)
    await notifyHolders(tx, 'service.manage', {
      kind: 'call_customer',
      title: `Low rating: ${given.customerName} gave ${given.label} ${given.stars}/5`,
      body: `${person.name ?? 'Their person'} will call them ${callWhen(promise)}.`,
      ...(given.projectId ? { subject: { type: 'project' as const, id: given.projectId } } : {}),
      dedupeKey: `${given.key}:desk`,
    });
  return { name: person.name, when: callWhen(promise) };
}
