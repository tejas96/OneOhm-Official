import {
  paymentMilestones,
  postMilestoneDue,
  projectActivities,
  projects,
  projectTasks,
  type Transaction,
  taskDependencies,
} from '@oneohm/database';
import { startsWarranties } from '@oneohm/domain';
import { todayIn } from '@oneohm/shared';
import { and, eq, inArray, isNull, ne, sql } from 'drizzle-orm';
import { conflict } from '../../common/http/errors';
import { recordInstalledAssets } from '../after-sales/installed-assets.record';
import { settleWorkOrderForTask } from '../contractors/work-order-settle';
import { syncLoanFromTask } from '../finance/loan-task-sync';
import { journeyOnComplete, journeyOnReady } from '../journey/journey-auto';
import { tellCustomerMilestonesDue } from '../online-payments/milestone-due-notice';
import { recordSubsidyClaim } from '../quotations/subsidy-claim';
import { applyPendingCredit } from '../self-survey/survey-credit';
import { closeVisitsOnTaskDone } from '../site-activity/site-visit-task-done';
import { openVisitForTask } from '../visits/visit-reads';
import { finishVisit } from '../visits/visit-store';
import { awardTaskPoints } from '../workforce/points';
import { askForStageRating } from '../workforce/rating-request';
import { closeIfSettled } from './financial-closure';
import { syncSiteFromTask } from './site-from-survey';
import { tellCustomerAbout, tellManagerDone } from './task-messages';
import { followLateFinish } from './task-schedule';

type TaskRow = typeof projectTasks.$inferSelect;

/**
 * What finishing a task sets off, in the same transaction (PRD 3.7, Flow C): unlock the
 * next tasks, make payment milestones due, mark the project operational, tell the
 * customer when the task is configured to, and record it all in the project history.
 */
export async function finishTask(tx: Transaction, task: TaskRow, userId: string): Promise<void> {
  const now = new Date();
  // Only one finish wins: a second one at the same moment finds it done and stops, so
  // nothing after this (payments, points) runs twice.
  const finished = await tx
    .update(projectTasks)
    .set({ status: 'completed', completedAt: now, completedByUserId: userId, updatedAt: now })
    .where(and(eq(projectTasks.id, task.id), ne(projectTasks.status, 'completed')))
    .returning({ id: projectTasks.id });
  if (finished.length === 0) throw conflict('This task is already done.', 'done');
  // Whoever is still checked in at the site for it leaves with it: the visit ends now.
  await closeVisitsOnTaskDone(tx, task, now);
  // The visit for this task happened, whoever did not tick it.
  const visit = await openVisitForTask(tx, task.id);
  if (visit) await finishVisit(tx, visit, userId, task.title);

  const dependents = await tx
    .select({ taskId: taskDependencies.taskId })
    .from(taskDependencies)
    .where(eq(taskDependencies.dependsOnTaskId, task.id));
  for (const { taskId } of dependents) {
    const open = await tx
      .select({ id: projectTasks.id })
      .from(taskDependencies)
      .innerJoin(projectTasks, eq(projectTasks.id, taskDependencies.dependsOnTaskId))
      .where(and(eq(taskDependencies.taskId, taskId), ne(projectTasks.status, 'completed')));
    if (open.length === 0) {
      const [ready] = await tx
        .update(projectTasks)
        .set({ status: 'ready', updatedAt: now })
        .where(and(eq(projectTasks.id, taskId), eq(projectTasks.status, 'pending')))
        .returning();
      // Dispatch is next: ask the customer whether the roof is ready (if the step may message them).
      if (ready) await journeyOnReady(tx, ready);
    }
  }

  if (task.onComplete === 'project_operational') {
    await tx
      .update(projects)
      .set({ status: 'operational', operationalAt: now, updatedAt: now })
      .where(eq(projects.id, task.projectId));
  } else if (task.onComplete) {
    await milestonesFallDue(tx, task.projectId, task.onComplete, userId, now);
  }

  // Commissioning records the installed system and starts its warranties (PRD 3.17), even
  // when the commissioning task's "When done" was changed. Recording twice keeps the first.
  if (startsWarranties(task)) {
    await recordInstalledAssets(tx, task.projectId, todayIn('Asia/Kolkata', now));
  }

  const remaining = await tx
    .select({ id: projectTasks.id })
    .from(projectTasks)
    .where(and(eq(projectTasks.projectId, task.projectId), ne(projectTasks.status, 'completed')));
  if (remaining.length === 0) {
    await tx
      .update(projects)
      .set({ status: 'completed', updatedAt: now })
      .where(eq(projects.id, task.projectId));
    // Usually the money is in before the last task (subsidy release), so close here too.
    await closeIfSettled(tx, task.projectId);
  }

  // The journey runs first: a step with a richer message of its own skips the generic update.
  // A loan step writes what it recorded into the loan record (QA F45).
  await syncLoanFromTask(tx, task, userId);
  // A survey's floors become the site's (QA F5).
  await syncSiteFromTask(tx, task, userId);
  const toldInJourney = await journeyOnComplete(tx, task, userId);
  await tellCustomerAbout(tx, task, 'completed', toldInJourney);
  await tellManagerDone(tx, task, userId);
  await tx.insert(projectActivities).values({
    projectId: task.projectId,
    taskId: task.id,
    kind: 'task_completed',
    message: `${task.title} completed.`,
    userId,
  });
  // Late work moves the tasks waiting on it later by the slip (PRD 3.6).
  await followLateFinish(tx, task, now, userId);
  // A contractor's work order settles into a payable once all its tasks are done.
  await settleWorkOrderForTask(tx, task.id, userId);
  // One subsidy per property (PRD 3.5): a released subsidy marks the site.
  await recordSubsidyClaim(tx, task, userId);
  // Fair points for whoever handed it in (spec 3.7); a missed part shows, nothing is lost.
  await awardTaskPoints(tx, task, userId);
  // A finished customer-visible stage asks the customer how it went (PRD Flow G1).
  await askForStageRating(tx, task);
}

/** Facts a task still needs, after what was sent now and what the project already knows. */
export function missingCaptures(
  captures: readonly string[],
  sent: Readonly<Record<string, string>>,
  known: ReadonlySet<string>,
): string[] {
  return captures.filter((key) => !(sent[key]?.trim() || known.has(key)));
}

export async function projectIdsOf(tx: Transaction, taskIds: readonly string[]): Promise<string[]> {
  if (taskIds.length === 0) return [];
  const rows = await tx
    .select({ projectId: projectTasks.projectId })
    .from(projectTasks)
    .where(inArray(projectTasks.id, [...taskIds]));
  return [...new Set(rows.map((row) => row.projectId))];
}

/**
 * The project's payments that wait on this event fall due: the receivable is booked and
 * the customer is told. Once only: a payment already due is left alone, so the task and
 * the store's dispatch can both call it.
 */
export async function milestonesFallDue(
  tx: Transaction,
  projectId: string,
  trigger: string,
  userId: string | null,
  now = new Date(),
): Promise<void> {
  // A self-survey discount that had no payment to come off goes on the one about to fall due (still upcoming now).
  await applyPendingCredit(tx, projectId, userId);
  // "Not due yet" is an empty due date: an advance may already have part-paid it.
  const due = await tx
    .update(paymentMilestones)
    .set({
      status: sql`case when ${paymentMilestones.status} = 'upcoming' then 'due'::milestone_status else ${paymentMilestones.status} end`,
      dueAt: now,
      updatedAt: now,
    })
    .where(
      and(
        eq(paymentMilestones.projectId, projectId),
        eq(paymentMilestones.trigger, trigger),
        isNull(paymentMilestones.dueAt),
      ),
    )
    .returning({ id: paymentMilestones.id });
  // The receivable is booked in the same transaction (PRD 3.11, Flow D).
  for (const milestone of due) await postMilestoneDue(tx, milestone.id, userId);
  // The customer hears that a payment is due, with a pay link when online payments are on.
  await tellCustomerMilestonesDue(
    tx,
    due.map((milestone) => milestone.id),
  );
}
