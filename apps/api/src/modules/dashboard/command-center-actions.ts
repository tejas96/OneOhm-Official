import type { ActionItem } from '@oneohm/api-contracts';
import {
  type Database,
  discoms,
  paymentMilestones,
  payments,
  priceCutWaits,
  projects,
  projectTasks,
  quotations,
} from '@oneohm/database';
import { type DashboardSettings } from '@oneohm/domain';
import { formatInrCompact } from '@oneohm/shared';
import { and, eq, inArray, isNotNull, ne, sql } from 'drizzle-orm';
import { inboxHref } from '../business-settings/approval-links';
import { daysSince } from './business-days';
import { assignmentConfirmations } from './command-center-confirm';
import { lateChats, leadFollowUps, unownedLeads } from './command-center-people-actions';
import { plural } from './command-center-plural';

/** What needs the owner, most urgent first; each item has one next action (PRD 3.1). */
export async function buildActions(
  db: Database,
  today: string,
  settings: DashboardSettings,
): Promise<ActionItem[]> {
  const groups = await Promise.all([
    latePayments(db, today, settings.paymentLateDays),
    lateChats(db),
    longDiscomWaits(db, today, settings.discomWaitDays),
    pendingDiscounts(db),
    bankClaims(db),
    taskAlerts(db, today),
    assignmentConfirmations(db),
    leadFollowUps(db, today),
    unownedLeads(db),
  ]);
  return groups.flat().slice(0, settings.actionsShown);
}

async function latePayments(db: Database, today: string, lateDays: number): Promise<ActionItem[]> {
  const rows = await db
    .select({
      id: paymentMilestones.id,
      label: paymentMilestones.label,
      left: sql<string>`${paymentMilestones}.amount_paise - coalesce((select sum(p.amount_paise) from ${payments} p where p.milestone_id = ${paymentMilestones}.id), 0)`,
      dueAt: paymentMilestones.dueAt,
      projectId: projects.id,
      name: projects.name,
    })
    .from(paymentMilestones)
    .innerJoin(projects, eq(projects.id, paymentMilestones.projectId))
    .where(
      and(
        inArray(paymentMilestones.status, ['due', 'partly_paid']),
        eq(paymentMilestones.payer, 'customer'),
        isNotNull(paymentMilestones.dueAt),
        ne(projects.status, 'cancelled'),
      ),
    );
  return rows
    .map((row) => ({ row, days: daysSince(row.dueAt, today) }))
    .filter(({ days }) => days > lateDays)
    .map(({ row, days }) => ({
      id: `pay-${row.id}`,
      tone: 'overdue' as const,
      title: `${row.label} is ${days} days overdue`,
      detail: `${row.name} · ${formatInrCompact(Number(row.left))} left to pay`,
      action: 'Send reminder',
      party: 'customer' as const,
      href: `/projects/${row.projectId}?tab=payments&milestone=${row.id}`,
    }));
}

async function longDiscomWaits(
  db: Database,
  today: string,
  patienceDays: number,
): Promise<ActionItem[]> {
  const rows = await db
    .select({
      id: projectTasks.id,
      title: projectTasks.title,
      since: projectTasks.waitingSince,
      projectId: projects.id,
      name: projects.name,
      discom: discoms.code,
    })
    .from(projectTasks)
    .innerJoin(projects, eq(projects.id, projectTasks.projectId))
    .innerJoin(discoms, eq(discoms.id, projects.discomId))
    .where(
      and(
        eq(projectTasks.status, 'waiting'),
        eq(projectTasks.waitingParty, 'discom'),
        isNotNull(projectTasks.waitingSince),
      ),
    );
  return rows
    .map((row) => ({ row, days: daysSince(row.since, today) }))
    .filter(({ days }) => days >= patienceDays)
    .map(({ row, days }) => ({
      id: `discom-${row.id}`,
      tone: 'waiting' as const,
      title: `${row.title}: waiting ${days} days`,
      detail: `${row.name} · ${row.discom}`,
      action: `Call ${row.discom}`,
      party: 'discom' as const,
      href: `/projects/${row.projectId}?tab=tasks&task=${row.id}`,
    }));
}

async function pendingDiscounts(db: Database): Promise<ActionItem[]> {
  const rows = await db
    .select({ id: quotations.id, number: quotations.number })
    .from(quotations)
    // Only discounts above the limit wait for an approver (same rule as the inbox).
    .where(priceCutWaits);
  if (rows.length === 0) return [];
  return [
    {
      id: 'discounts',
      tone: 'review',
      title: plural(rows.length, 'Approve 1 discount', 'Approve # discounts'),
      detail: rows.map((row) => row.number).join(', '),
      action: 'Review',
      party: 'internal',
      // One: the quote itself (Approve is there). Several: the inbox, where each has Approve.
      href: rows.length === 1 && rows[0] ? `/quotations/${rows[0].id}` : inboxHref(['discount']),
    },
  ];
}

async function bankClaims(db: Database): Promise<ActionItem[]> {
  const rows = await db
    .select({
      id: projectTasks.id,
      projectId: projects.id,
      name: projects.name,
      lender: projects.lenderName,
      loan: projects.loanPaise,
    })
    .from(projectTasks)
    .innerJoin(projects, eq(projects.id, projectTasks.projectId))
    .where(
      and(
        eq(projectTasks.templateKey, 'loan_disbursement_claim'),
        inArray(projectTasks.status, ['ready', 'in_progress']),
      ),
    );
  return rows.map((row) => ({
    id: `claim-${row.id}`,
    tone: 'onTrack' as const,
    title: 'Bank disbursement ready to claim',
    detail: `${row.name} · ${row.lender ?? 'Bank'} · ${formatInrCompact(row.loan)}`,
    action: 'Claim',
    party: 'bank' as const,
    href: `/projects/${row.projectId}?tab=tasks&task=${row.id}`,
  }));
}

async function taskAlerts(db: Database, today: string): Promise<ActionItem[]> {
  const open = await db
    .select({ assignee: projectTasks.assigneeUserId, dueDate: projectTasks.dueDate })
    .from(projectTasks)
    .innerJoin(projects, eq(projects.id, projectTasks.projectId))
    .where(
      and(
        ne(projectTasks.status, 'completed'),
        inArray(projects.status, ['active', 'operational']),
      ),
    );
  const overdue = open.filter((task) => task.dueDate < today).length;
  const unassigned = open.filter((task) => task.assignee === null).length;
  const items: ActionItem[] = [];
  if (overdue > 0)
    items.push({
      id: 'overdue',
      tone: 'overdue',
      title: plural(overdue, '1 task is overdue', '# tasks are overdue'),
      detail: 'Across live projects',
      action: 'Review',
      party: 'internal',
      href: '/command-center/tasks?show=overdue',
    });
  if (unassigned > 0)
    items.push({
      id: 'unassigned',
      tone: 'atRisk',
      title: plural(unassigned, '1 task has no one assigned', '# tasks have no one assigned'),
      detail: 'Add people to the roles, or assign by hand',
      action: 'Assign',
      party: 'internal',
      href: '/command-center/tasks?show=unassigned',
    });
  return items;
}
