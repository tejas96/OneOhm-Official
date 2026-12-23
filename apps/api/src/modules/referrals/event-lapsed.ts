import type { DatabaseExecutor } from '@oneohm/database';
import { eventReachedAt, type QualifyingEvent } from '@oneohm/domain';
import { conflict } from '../../common/http/errors';
import { projectFacts } from './project-events';

interface Earned {
  readonly id: string;
  readonly projectId: string;
  readonly qualifyingEvent: QualifyingEvent;
  readonly status: string;
}

/**
 * Commissions and rewards not paid yet whose reason is gone: the customer's advance was
 * taken back, or the project was cancelled. They wait (on hold) and go on by themselves
 * once the project reaches the event again.
 */
export async function onHoldIds(
  db: DatabaseExecutor,
  entries: readonly Earned[],
): Promise<ReadonlySet<string>> {
  const open = entries.filter((entry) => entry.status === 'pending' || entry.status === 'approved');
  const facts = await projectFacts(
    db,
    open.map((entry) => entry.projectId),
  );
  return new Set(
    open
      .filter((entry) => {
        const project = facts.get(entry.projectId);
        if (!project || project.status === 'cancelled') return true;
        return eventReachedAt(entry.qualifyingEvent, project) === null;
      })
      .map((entry) => entry.id),
  );
}

/** Refuses to approve or pay an entry that is on hold. */
export async function assertNotOnHold(db: DatabaseExecutor, entry: Earned): Promise<void> {
  // The row was just moved on, so look at it as it was: still to be decided or paid.
  const held = await onHoldIds(db, [{ ...entry, status: 'pending' }]);
  if (held.size === 0) return;
  throw conflict(
    entry.qualifyingEvent === 'advance_paid'
      ? "On hold: the customer's advance was taken back, or the project was cancelled. It goes on when the advance is paid again."
      : 'On hold: the project is cancelled, or has not reached the step that earns this.',
    'on_hold',
  );
}
