import { Inject, Injectable } from '@nestjs/common';
import type { MyWorkday } from '@oneohm/api-contracts';
import { leaveRequests, pointsEntries } from '@oneohm/database';
import { CORRECTION_WINDOW_DAYS } from '@oneohm/domain';
import { monthOf, todayIn } from '@oneohm/shared';
import { and, eq } from 'drizzle-orm';
import type { Actor } from '../../common/auth/actor';
import { DATABASE, type Database } from '../../config/core.module';
import { AttendanceService } from './attendance.service';
import { staffCalendar } from './holiday-days';
import { balancesOf, crossYearHolidays } from './leave-balances';
import { lifetimePoints } from './points-total';
import { loadPolicy } from './policy';
import { trackingFor } from './tracking';
import { readDays, readLeave, readOpenDay, readPoints } from './workforce-read';

/** The person's own day for the field app's Today screen (PRD 4.1). */
@Injectable()
export class WorkdayService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly attendance: AttendanceService,
  ) {}

  async get(actor: Actor): Promise<MyWorkday> {
    const today = todayIn();
    const policy = await loadPolicy(this.db);
    const [days, open, consent, tracking, leave, points, calendar] = await Promise.all([
      readDays(this.db, today, [actor.userId]),
      readOpenDay(this.db, actor.userId),
      this.attendance.consented(actor.userId),
      trackingFor(this.db, actor.userId),
      readLeave(this.db, policy, eq(leaveRequests.userId, actor.userId)),
      readPoints(
        this.db,
        and(eq(pointsEntries.userId, actor.userId), eq(pointsEntries.status, 'approved')),
        500,
      ),
      staffCalendar(this.db, policy, today),
    ]);
    // India months, the same rule as My rewards and the monthly review.
    const month = monthOf(new Date());
    const total = await lifetimePoints(this.db, actor.userId);
    const leaveRows = leave.map((item) => item.row);
    return {
      // Today's day, else the day left open from before (A2): Check out still shows after
      // midnight, and a check-out then ends that day instead of starting a new one.
      today: days.get(actor.userId) ?? open ?? null,
      businessDate: today,
      consent: {
        given: consent.given,
        answered: consent.answered,
        at: consent.at?.toISOString() ?? null,
        version: consent.version,
        currentVersion: tracking.status.consentVersion,
      },
      tracking: tracking.status.state,
      attendance: {
        dayStart: policy.attendance.dayStart,
        dayEnd: policy.attendance.dayEnd,
        // On for this person: their own setting, their roles or the company (PRD 4.3).
        captureLocation: tracking.switchedOn,
        retentionDays: policy.attendance.retentionDays,
        correctionWindowDays: CORRECTION_WINDOW_DAYS,
      },
      balances: balancesOf(
        policy,
        leaveRows,
        today.slice(0, 4),
        await crossYearHolidays(this.db, leaveRows),
      ),
      calendar,
      leave: leave
        .map((item) => item.record)
        .filter((record) => record.toDate >= today || record.status === 'pending')
        .slice(0, 10),
      points: {
        total,
        thisMonth: points
          .filter((entry) => monthOf(new Date(entry.createdAt)) === month)
          .reduce((sum, entry) => sum + entry.points, 0),
        recent: points.slice(0, 8),
      },
    };
  }
}
