import { type DatabaseExecutor, personProfiles } from '@oneohm/database';
import {
  EMERGENCY_LEAVE_BACK_DAYS,
  type LeaveStartProblem,
  leaveStartProblem,
} from '@oneohm/domain';
import { eq } from 'drizzle-orm';
import { invalid } from '../../common/http/errors';

const WORDS: Readonly<Record<LeaveStartProblem, readonly [message: string, box: string]>> = {
  planned_too_late: [
    'Planned leave starts tomorrow or later. For today, choose Emergency.',
    'Pick tomorrow or later, or choose Emergency.',
  ],
  before_joining: ['These days are before the joining date.', 'Pick a day after joining.'],
  too_long_ago: [
    `Emergency leave can start at most ${EMERGENCY_LEAVE_BACK_DAYS} days ago.`,
    `Pick a day in the last ${EMERGENCY_LEAVE_BACK_DAYS} days.`,
  ],
};

/** Refuses leave that starts on a day it cannot start on, with the reason on the first day. */
export async function assertLeaveStart(
  db: DatabaseExecutor,
  userId: string,
  leave: { readonly fromDate: string; readonly emergency: boolean },
  today: string,
): Promise<void> {
  const [profile] = await db
    .select({ joinedOn: personProfiles.joinedOn })
    .from(personProfiles)
    .where(eq(personProfiles.userId, userId))
    .limit(1);
  const problem = leaveStartProblem(leave, today, profile?.joinedOn ?? null);
  if (!problem) return;
  const [message, fromDate] = WORDS[problem];
  throw invalid(message, { fromDate });
}
