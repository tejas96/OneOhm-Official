import { Inject, Injectable } from '@nestjs/common';
import type { SetVisit, Visit, VisitScope, VisitsOf } from '@oneohm/api-contracts';
import { homeNameOf, leads, projectTasks, users, visits } from '@oneohm/database';
import {
  isPresenceKind,
  isWorkingDay,
  OPEN_VISIT_STATUSES,
  slotLabel,
  visitNotNeeded,
} from '@oneohm/domain';
import { todayIn } from '@oneohm/shared';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { recordAudit } from '../../common/audit';
import { type Actor, assertCan } from '../../common/auth/actor';
import { loadCalendar } from '../../common/calendar';
import { conflict, invalid, notFound } from '../../common/http/errors';
import { DATABASE, type Database, ENVIRONMENT } from '../../config/core.module';
import type { Environment } from '../../config/environment';
import { leadVisibility } from '../crm/lead-read';
import { bookedMessageOff, tellBooked } from './visit-booked';
import type { VisitRow } from './visit-effects';
import { openVisitFor, scopeOfRow, targetOf, taskVisitKind, type VisitTarget } from './visit-reads';
import { assertReadyForDate, unfinishedBefore } from './visit-ready';
import { cancelVisit, finishVisit, saveVisit } from './visit-store';
import { tellCancelled, visitContext } from './visit-tell';
import { daysFor, timesFor } from './visit-times';

/** Staff set, move, cancel and finish visits (redesign §8, §18 actions 4, 5 and 12). */
@Injectable()
export class VisitsService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(ENVIRONMENT) private readonly env: Environment,
  ) {}

  private async allowed(actor: Actor, scope: VisitScope): Promise<void> {
    if (!scope.taskId && !scope.serviceRequestId && !scope.leadId)
      throw invalid('Choose a task, a lead or a service request.', {});
    if (scope.taskId) return assertCan(actor, 'projects.manage', 'tasks.assign');
    if (scope.serviceRequestId) return assertCan(actor, 'service.manage');
    assertCan(actor, 'leads.manage');
    const [lead] = await this.db
      .select({ id: leads.id })
      .from(leads)
      .where(and(eq(leads.id, scope.leadId ?? ''), leadVisibility(actor)));
    if (!lead) throw notFound('That lead');
  }

  async of(actor: Actor, scope: VisitScope): Promise<VisitsOf> {
    await this.allowed(actor, scope);
    if (scope.taskId && !(await taskVisitKind(this.db, scope.taskId)))
      return {
        kind: null,
        presence: false,
        customerMessages: false,
        visits: [],
        taskStartDate: null,
        freeDays: [],
        freeTimes: {},
      };
    const target = await targetOf(this.db, scope);
    const rows = await this.db
      .select()
      .from(visits)
      .where(this.where(target))
      .orderBy(desc(visits.createdAt))
      .limit(5);
    return {
      kind: target.kind,
      presence: isPresenceKind(target.kind),
      customerMessages: target.mayMessage,
      bookedMessageOff: await bookedMessageOff(this.db, target),
      chatOpen: target.mayMessage && (await visitContext(this.db, target)).chatOpen,
      visits: await Promise.all(rows.map((row) => this.present(row, target))),
      taskStartDate: target.taskId ? await this.taskStart(target.taskId) : null,
      ...(await this.freeTimes(target)),
    };
  }

  /** Confirms the customer's pick, moves the open visit, or books a day with no pick. */
  async set(actor: Actor, body: SetVisit): Promise<Visit> {
    await this.allowed(actor, body);
    const target = await targetOf(this.db, body);
    const today = todayIn(this.env.BUSINESS_TIMEZONE);
    const presence = isPresenceKind(target.kind);
    if (body.day < today)
      throw invalid('Pick today or a later day.', { day: 'This day has passed.' });
    if (
      !presence &&
      !isWorkingDay(body.day, await loadCalendar(this.db, this.env.BUSINESS_TIMEZONE))
    )
      throw invalid('We do not visit on a day off or a holiday.', {
        day: 'Pick a working day (Settings → Working time & holidays).',
      });
    if (target.taskId)
      assertReadyForDate(target.kind, await unfinishedBefore(this.db, target.taskId));
    const existing = await openVisitFor(this.db, target);
    return this.db.transaction(async (tx) => {
      const { row, moved } = await saveVisit(
        tx,
        target,
        {
          day: body.day,
          slot: body.slot,
          ...(body.startMin !== undefined ? { startMin: body.startMin } : {}),
          status: 'confirmed',
          by: 'staff',
          userId: actor.userId,
        },
        existing,
        new Date(),
        this.env.BUSINESS_TIMEZONE,
      );
      const told = target.mayMessage && (await tellBooked(tx, target, row, moved, actor.userId));
      return { ...(await this.present(row, target, tx)), told };
    });
  }

  async cancel(actor: Actor, id: string, reason: string | undefined): Promise<Visit> {
    const row = await this.open(id);
    await this.allowed(actor, scopeOfRow(row));
    const target = await targetOf(this.db, scopeOfRow(row));
    return this.db.transaction(async (tx) => {
      const done = await cancelVisit(
        tx,
        row,
        actor.userId,
        reason ?? 'Cancelled by the team',
        target.title,
      );
      if (!done) throw conflict('This visit already changed.', 'visit_changed');
      const told =
        target.mayMessage &&
        (await tellCancelled(
          tx,
          await visitContext(tx, target),
          { kind: row.kind, home: target.home },
          `visit:cancel:${id}`,
        ));
      return { ...(await this.present(done, target, tx)), told };
    });
  }

  async done(actor: Actor, id: string): Promise<Visit> {
    // A visit nobody ticked in time (missed) can still be marked done when it did happen.
    const row = await this.open(id, ['missed']);
    await this.allowed(actor, scopeOfRow(row));
    const target = await targetOf(this.db, scopeOfRow(row));
    return this.db.transaction(async (tx) => {
      const done = await finishVisit(tx, row, actor.userId, target.title);
      await recordAudit(tx, actor.userId, 'visit.marked_done', 'visit', id);
      return this.present(done, target, tx);
    });
  }

  private async taskStart(taskId: string): Promise<string | null> {
    const [task] = await this.db
      .select({ start: projectTasks.startDate })
      .from(projectTasks)
      .where(eq(projectTasks.id, taskId));
    return task?.start ?? null;
  }

  private async open(id: string, also: readonly string[] = []): Promise<VisitRow> {
    const [row] = await this.db.select().from(visits).where(eq(visits.id, id));
    if (!row) throw notFound('That visit');
    if (!OPEN_VISIT_STATUSES.some((status) => status === row.status) && !also.includes(row.status))
      throw conflict('This visit is already closed.', 'closed');
    return row;
  }

  /** One person cannot have two visits in one slot. */
  /** The days staff can book for this crew and each day's free times (one engine with the customer's). */
  private async freeTimes(target: VisitTarget) {
    if (isPresenceKind(target.kind)) return { freeDays: [], freeTimes: {} };
    const query = {
      crew: target.crew,
      who: 'staff' as const,
      timeZone: this.env.BUSINESS_TIMEZONE,
    };
    const freeDays = await daysFor(this.db, query);
    const freeTimes: Record<string, { startMin: number; endMin: number; label: string }[]> = {};
    for (const day of freeDays)
      freeTimes[day] = (await timesFor(this.db, day, query)).map(({ startMin, endMin, label }) => ({
        startMin,
        endMin,
        label,
      }));
    return { freeDays, freeTimes };
  }

  private where(target: VisitTarget) {
    return target.taskId
      ? eq(visits.taskId, target.taskId)
      : target.serviceRequestId
        ? eq(visits.serviceRequestId, target.serviceRequestId)
        : and(eq(visits.leadId, target.leadId ?? ''), eq(visits.kind, 'survey'));
  }

  private async present(
    row: VisitRow,
    target: VisitTarget,
    db: Database | Parameters<Parameters<Database['transaction']>[0]>[0] = this.db,
  ): Promise<Visit> {
    const crew = row.crewUserIds.length
      ? await db
          .select({ id: users.id, name: users.fullName, phone: users.phoneE164 })
          .from(users)
          .where(inArray(users.id, row.crewUserIds))
      : [];
    return {
      id: row.id,
      kind: row.kind,
      status: row.status,
      day: row.day,
      slot: row.slot,
      startMin: row.startMin,
      endMin: row.endMin,
      time: row.startMin != null && row.endMin != null ? slotLabel(row.startMin, row.endMin) : null,
      home: target.home || (await homeNameOf(db, row.projectId, row.propertyId)),
      taskId: row.taskId,
      leadId: row.leadId,
      serviceRequestId: row.serviceRequestId,
      crew,
      proposedBy: row.proposedBy,
      customerConfirmedAt: row.customerConfirmedAt?.toISOString() ?? null,
      customerCannotAt: row.customerCannotAt?.toISOString() ?? null,
      customerMessages: target.mayMessage,
      notNeeded: visitNotNeeded(row),
    };
  }
}
