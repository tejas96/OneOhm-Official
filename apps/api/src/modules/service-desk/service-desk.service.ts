import { Inject, Injectable } from '@nestjs/common';
import type {
  FeedbackEntry,
  ServiceAssignee,
  ServiceTicket,
  serviceTicketInputSchema,
  serviceTicketQuerySchema,
} from '@oneohm/api-contracts';
import {
  categoryHours,
  customerFeedback,
  customers,
  type DatabaseExecutor,
  holdersOf,
  notify,
  openServiceRequest,
  projects,
  readBusinessCalendar,
  serviceCategories,
  serviceRequests,
  siteVisits,
  users,
} from '@oneohm/database';
import { slaBreached } from '@oneohm/domain';
import { and, desc, eq, inArray, ne, sql } from 'drizzle-orm';
import type { z } from 'zod';
import { recordAudit } from '../../common/audit';
import { invalid, notFound } from '../../common/http/errors';
import { queueWhatsApp } from '../../common/outbox';
import { pickableCategory } from '../../common/read-models/service-categories';
import { serviceRequestRows, toTicket } from '../../common/read-models/service-request-rows';
import { announceServiceRequest } from '../../common/service-request-notice';
import { DATABASE, type Database } from '../../config/core.module';
import { tellFixed } from '../care/fixed-check';
import { tellServiceStatus } from '../care/service-status';
import { followAssignee, lockVisitTarget } from '../visits/follow-assignee';
import { changesFor, type Patch } from './service-ticket-changes';

type Ticket = ServiceTicket;
type Query = z.infer<typeof serviceTicketQuerySchema>;
type TicketInput = z.infer<typeof serviceTicketInputSchema>;
/** Letters a fix note needs when no one visited the site. */
const NOTE_WITHOUT_VISIT = 10;
const STATUS_LABEL: Readonly<Record<Ticket['status'], string>> = {
  open: 'received',
  in_progress: 'being worked on',
  resolved: 'resolved',
};

export function matchesSla(ticket: Ticket, filter: Query['sla']): boolean {
  if (!filter) return true;
  if (filter === 'breached') return slaBreached(ticket.sla);
  return ticket.sla.response === 'due_soon' || ticket.sla.resolution === 'due_soon';
}

type Row = Awaited<ReturnType<typeof serviceRequestRows>>[number];

const topicOf = (row: Row) => (row.customerLabel ?? row.label ?? 'your request').toLowerCase();

/** The customer hears the request moved on: in their chat when "being worked on", else the template. */
async function tellStatus(tx: DatabaseExecutor, current: Row, status: Ticket['status'], now: Date) {
  const { request, customer } = current;
  if (status === 'in_progress') {
    const topic = topicOf(current);
    await tellServiceStatus(
      tx,
      { id: request.id, category: request.category, topic, customer },
      status,
      now,
    );
    return;
  }
  await queueWhatsApp(
    tx,
    customer.phone,
    'service_update',
    { customer: customer.name, topic: topicOf(current), status: STATUS_LABEL[status] },
    `service:${request.id}:${status}:${now.getTime()}`,
  );
}

function assignedNotice(current: Row, owner: string, now: Date) {
  const { request } = current;
  return {
    kind: 'service_assigned',
    title: 'Service request for you',
    body: `${current.label ?? request.category}: ${current.customer.name}. ${request.description.slice(0, 100)}`,
    subject: { type: 'service_request' as const, id: request.id, projectId: request.projectId },
    dedupeKey: `service_assigned:${request.id}:${owner}:${now.getTime()}`,
  };
}

/** The customer must exist, and a project named must be theirs. */
async function assertCustomerProject(
  tx: DatabaseExecutor,
  customerId: string,
  projectId: string | null,
): Promise<void> {
  const [customer] = await tx
    .select({ id: customers.id })
    .from(customers)
    .where(eq(customers.id, customerId))
    .limit(1);
  if (!customer) throw notFound('That customer');
  if (!projectId) return;
  const [project] = await tx
    .select({ customerId: projects.customerId })
    .from(projects)
    .where(eq(projects.id, projectId))
    .limit(1);
  if (project?.customerId !== customerId)
    throw invalid('Pick one of this customer’s projects.', {
      projectId: 'That project is not this customer’s.',
    });
}

/** Customer service requests and ratings, as the office sees and works them. */
@Injectable()
export class ServiceDeskService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async tickets(query: Query = {}): Promise<Ticket[]> {
    const rows = await serviceRequestRows(
      this.db,
      query.status ? eq(serviceRequests.status, query.status) : undefined,
    );
    const now = new Date();
    return rows
      .map((row) => toTicket(row, now))
      .filter((ticket) => !query.kind || ticket.kind === query.kind)
      .filter((ticket) => matchesSla(ticket, query.sla));
  }

  private async one(id: string) {
    const [row] = await serviceRequestRows(this.db, eq(serviceRequests.id, id));
    if (!row) throw notFound('That service request');
    return row;
  }

  /** Everyone who works service requests, least busy first; people on leave last. */
  async assignees(): Promise<ServiceAssignee[]> {
    const ids = await holdersOf(this.db, 'service.manage');
    if (ids.length === 0) return [];
    const people = await this.db
      .select({ id: users.id, name: users.fullName, onLeave: users.onLeave })
      .from(users)
      .where(inArray(users.id, ids));
    const loads = await this.db
      .select({ userId: serviceRequests.assigneeUserId, open: sql<number>`count(*)::int` })
      .from(serviceRequests)
      .where(
        and(ne(serviceRequests.status, 'resolved'), inArray(serviceRequests.assigneeUserId, ids)),
      )
      .groupBy(serviceRequests.assigneeUserId);
    return people
      .map((person) => ({
        ...person,
        open: loads.find((load) => load.userId === person.id)?.open ?? 0,
      }))
      .sort(
        (left, right) =>
          Number(left.onLeave) - Number(right.onLeave) ||
          left.open - right.open ||
          left.name.localeCompare(right.name),
      );
  }

  /**
   * QA F1: a request the office logs for a customer who phoned or walked in. Same service
   * levels and owner as one raised in the app; the customer gets a WhatsApp note.
   */
  async log(actorId: string, input: TicketInput): Promise<Ticket> {
    const id = await this.db.transaction(async (tx) => {
      await assertCustomerProject(tx, input.customerId, input.projectId ?? null);
      const projectId = input.projectId ?? null;
      const created = await openServiceRequest(tx, {
        customerId: input.customerId,
        projectId,
        category: await pickableCategory(tx, input.category),
        description: input.description,
      });
      await announceServiceRequest(
        tx,
        created,
        { projectId, description: input.description },
        actorId,
      );
      const [row] = await serviceRequestRows(tx, eq(serviceRequests.id, created.id));
      if (row) await tellStatus(tx, row, 'open', new Date());
      await recordAudit(tx, actorId, 'service_request.logged', 'service_request', created.id, {
        customerId: input.customerId,
        category: input.category,
      });
      return created.id;
    });
    return toTicket(await this.one(id), new Date());
  }

  /**
   * QA F2: a request closed with no check-in at the site says how it was fixed (a phone
   * call, a setting changed remotely), so "resolved" never stands for nothing done.
   */
  private async assertFixExplained(id: string, note: string | null | undefined): Promise<void> {
    const [visit] = await this.db
      .select({ id: siteVisits.id })
      .from(siteVisits)
      .where(eq(siteVisits.serviceRequestId, id))
      .limit(1);
    if (visit || (note?.trim().length ?? 0) >= NOTE_WITHOUT_VISIT) return;
    throw invalid('No one checked in at the site. Say how it was fixed, for example on a call.', {
      resolutionNote: 'Say how it was fixed without a site visit.',
    });
  }

  /** Changes a request; `tellCustomer` false keeps a reassignment quiet to the customer ("Send nearest"). */
  async update(
    actorId: string,
    id: string,
    patch: Patch,
    options: { readonly tellCustomer?: boolean } = {},
  ): Promise<Ticket> {
    const current = await this.one(id);
    const before = current.request;
    const moved = patch.category && patch.category !== before.category ? patch.category : null;
    if (moved) await this.assertCategory(moved);
    // The new category's reply-by and fix-by times replace the old ones.
    const recategory = moved
      ? {
          hours: await categoryHours(this.db, moved),
          scheduledFor: current.visitDueOn ?? null,
          calendar: await readBusinessCalendar(this.db),
        }
      : undefined;
    const resolving = patch.status === 'resolved' && before.status !== 'resolved';
    if (resolving) await this.assertFixExplained(id, patch.resolutionNote ?? before.resolutionNote);
    const now = new Date();
    await this.db.transaction(async (tx) => {
      if (patch.assigneeUserId !== undefined) await lockVisitTarget(tx, { serviceRequestId: id });
      await tx
        .update(serviceRequests)
        .set(changesFor(patch, before, now, recategory))
        .where(eq(serviceRequests.id, id));
      if (patch.status === 'resolved' && before.status !== 'resolved') {
        // "Fixed ✅ Is it working now?" with two buttons (redesign §12); the older update while it is off.
        await tellFixed(tx, { id, topicWords: topicOf(current) }, now);
      } else if (patch.status && patch.status !== before.status) {
        await tellStatus(tx, current, patch.status, now);
      }
      const owner = patch.assigneeUserId;
      if (owner !== undefined && owner !== before.assigneeUserId)
        await followAssignee(
          tx,
          { serviceRequestId: id },
          owner,
          actorId,
          undefined,
          options.tellCustomer ?? true,
        );
      if (owner && owner !== before.assigneeUserId && owner !== actorId) {
        await notify(tx, { userId: owner }, assignedNotice(current, owner, now));
      }
      const resolving = patch.status === 'resolved' && before.status !== 'resolved';
      const action = resolving ? 'service.resolved' : 'service.updated';
      await recordAudit(tx, actorId, action, 'service_request', id, patch);
    });
    return toTicket(await this.one(id), new Date());
  }

  private async assertCategory(key: string): Promise<void> {
    const [row] = await this.db
      .select({ active: serviceCategories.active })
      .from(serviceCategories)
      .where(eq(serviceCategories.key, key));
    if (!row?.active) throw invalid('Pick a category that is in use.', { category: 'Not in use.' });
  }

  async feedback(): Promise<FeedbackEntry[]> {
    const rows = await this.db
      .select({
        entry: customerFeedback,
        customerName: customers.name,
        projectCode: projects.code,
      })
      .from(customerFeedback)
      .innerJoin(customers, eq(customers.id, customerFeedback.customerId))
      .innerJoin(projects, eq(projects.id, customerFeedback.projectId))
      .orderBy(desc(customerFeedback.createdAt));
    return rows.map(({ entry, customerName, projectCode }) => ({
      id: entry.id,
      rating: entry.rating,
      comment: entry.comment,
      customer: { id: entry.customerId, name: customerName },
      project: { id: entry.projectId, code: projectCode },
      createdAt: entry.createdAt.toISOString(),
    }));
  }
}
