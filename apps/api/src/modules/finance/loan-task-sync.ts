import {
  projectFacts,
  projectLoans,
  projects,
  type projectTasks,
  type Transaction,
} from '@oneohm/database';
import { rupeesToPaise } from '@oneohm/shared';
import { and, eq, inArray } from 'drizzle-orm';
import { recordAudit } from '../../common/audit';

type LoanStatus = (typeof projectLoans.$inferSelect)['status'];

/** The loan's steps in order; a task never moves a loan back, nor out of rejected. */
const ORDER: readonly LoanStatus[] = [
  'collecting_documents',
  'submitted',
  'sanctioned',
  'disbursing',
  'disbursed',
];

const furthest = (current: LoanStatus, next: LoanStatus): LoanStatus =>
  current === 'rejected' || ORDER.indexOf(current) >= ORDER.indexOf(next) ? current : next;

/**
 * QA F45: the loan tasks and the loan record (Finance → Loans) are one story. Finishing
 * "Submit loan file to the bank" records the bank's application number and marks the
 * loan submitted; finishing "Bank loan sanction" records the sanctioned amount and date
 * and marks it sanctioned. Runs inside the task's finishing transaction.
 */
export async function syncLoanFromTask(
  tx: Transaction,
  task: typeof projectTasks.$inferSelect,
  userId: string,
): Promise<void> {
  if (task.templateKey !== 'loan_submission' && task.templateKey !== 'loan_approval') return;
  const [project] = await tx
    .select({ loan: projects.loan, lenderName: projects.lenderName })
    .from(projects)
    .where(eq(projects.id, task.projectId))
    .limit(1);
  if (!project?.loan) return;
  const rows = await tx
    .select({ key: projectFacts.key, value: projectFacts.value })
    .from(projectFacts)
    .where(
      and(
        eq(projectFacts.projectId, task.projectId),
        inArray(projectFacts.key, [
          'loan_application_number',
          'loan_sanctioned_amount',
          'loan_sanctioned_on',
        ]),
      ),
    );
  const fact = (key: string) => rows.find((row) => row.key === key)?.value.trim() || null;
  const submission = task.templateKey === 'loan_submission';
  const amount = fact('loan_sanctioned_amount');
  const changes = submission
    ? { applicationNumber: fact('loan_application_number') }
    : {
        sanctionedPaise: amount ? rupeesToPaise(Number(amount)) : null,
        sanctionedOn: fact('loan_sanctioned_on'),
      };
  const target: LoanStatus = submission ? 'submitted' : 'sanctioned';
  const [loan] = await tx
    .select()
    .from(projectLoans)
    .where(eq(projectLoans.projectId, task.projectId))
    .for('update')
    .limit(1);
  const kept = Object.fromEntries(Object.entries(changes).filter(([, value]) => value !== null));
  if (loan) {
    await tx
      .update(projectLoans)
      .set({
        ...kept,
        status: furthest(loan.status, target),
        updatedByUserId: userId,
        version: loan.version + 1,
        updatedAt: new Date(),
      })
      .where(eq(projectLoans.id, loan.id));
  } else {
    await tx.insert(projectLoans).values({
      projectId: task.projectId,
      lenderName: project.lenderName ?? 'Bank',
      status: target,
      ...kept,
      updatedByUserId: userId,
    });
  }
  await recordAudit(tx, userId, 'loan.saved', 'project', task.projectId, {
    from: 'task',
    task: task.templateKey,
    status: target,
    ...kept,
  });
}
