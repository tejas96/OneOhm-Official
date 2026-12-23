import type { ProjectTask } from '@oneohm/api-contracts';
import {
  type DatabaseExecutor,
  documents,
  projectFacts,
  projects,
  projectTasks,
  taskFreshness,
  users,
} from '@oneohm/database';
import {
  checklistFor,
  factApplies,
  factField,
  measurementsFor,
  missingEvidence,
  shownFact,
} from '@oneohm/domain';
import { todayIn } from '@oneohm/shared';
import { and, asc, eq, inArray, isNull, type SQL } from 'drizzle-orm';
import { userRefOf } from '../photo-url';
import { approverNamer } from './approver-names';
import { changeRequestsBlocking, openChangeRequestBlocks } from './change-request-blocks';
import { quotedPanelRanges, withPanelRange } from './panel-ranges';
import { projectStructureChoices, withStructureChoices } from './structure-choices';
import { assignmentStates } from './task-assignment-state';
import { loadTaskLinks } from './task-blocking';
import { reviewStateOf, reviewStates } from './task-review-state';
import { ownershipSignals } from './task-signals';
import { waitingPayments } from './unlocks-payment';
import { urgentChain } from './urgent-chain';

/** Tasks with their project, assignee and the titles of whatever still blocks them. */
export async function presentTasks(db: DatabaseExecutor, where: SQL): Promise<ProjectTask[]> {
  const rows = await db
    .select({
      task: projectTasks,
      code: projects.code,
      name: projects.name,
      projectStatus: projects.status,
      managerUserId: projects.managerUserId,
      projectType: projects.type,
      groundMount: projects.groundMount,
      assigneeName: users.fullName,
      assigneePhoto: users.avatarDocumentId,
    })
    .from(projectTasks)
    .innerJoin(projects, eq(projects.id, projectTasks.projectId))
    .leftJoin(users, eq(users.id, projectTasks.assigneeUserId))
    .where(where)
    .orderBy(asc(projectTasks.dueDate), asc(projectTasks.position));
  const ids = rows.map((row) => row.task.id);
  const { deps, dependents } = await loadTaskLinks(db, ids);
  const freshness = await taskFreshness(
    db,
    rows.map(({ task }) => task),
    todayIn(),
  );
  const setterIds = [
    ...new Set(rows.map((row) => row.task.prioritySetByUserId).filter((id) => id !== null)),
  ];
  const setters = setterIds.length
    ? await db
        .select({ id: users.id, fullName: users.fullName })
        .from(users)
        .where(inArray(users.id, setterIds))
    : [];
  const files = ids.length
    ? await db
        .select()
        .from(documents)
        .where(
          and(
            inArray(documents.taskId, ids),
            isNull(documents.replacedAt),
            isNull(documents.removedAt),
          ),
        )
        .orderBy(asc(documents.createdAt))
    : [];
  const projectIds = [...new Set(rows.map((row) => row.task.projectId))];
  const facts = projectIds.length
    ? await db
        .select({
          projectId: projectFacts.projectId,
          key: projectFacts.key,
          value: projectFacts.value,
        })
        .from(projectFacts)
        .where(inArray(projectFacts.projectId, projectIds))
    : [];
  const changeBlocks = await openChangeRequestBlocks(db, projectIds);
  const panelRanges = await quotedPanelRanges(db, projectIds);
  const structures = await projectStructureChoices(
    db,
    rows
      .filter((row) => row.task.captures.includes('structure_type'))
      .map((row) => row.task.projectId),
  );
  const assignment = await assignmentStates(
    db,
    rows.map((row) => row.task),
  );
  const reviews = await reviewStates(
    db,
    rows.map((row) => ({ ...row.task, managerUserId: row.managerUserId })),
  );
  const today = todayIn();
  const [waiting, chain, approversOf] = await Promise.all([
    waitingPayments(db, projectIds),
    urgentChain(db, projectIds),
    approverNamer(
      db,
      rows.map((row) => row.managerUserId),
    ),
  ]);
  return rows.map(
    ({
      task: stored,
      code,
      name,
      projectStatus,
      assigneeName,
      assigneePhoto,
      managerUserId,
      ...site
    }) => {
      const cancelled = projectStatus === 'cancelled';
      // A fact the site cannot have is not asked for, even on tasks made before the rule (QA F49).
      const task = {
        ...stored,
        captures: stored.captures.filter((key) => factApplies(key, site)),
      };
      const attached = files.filter((file) => file.taskId === task.id);
      const changes =
        task.status === 'completed'
          ? []
          : changeRequestsBlocking(changeBlocks.get(task.projectId), task);
      const measurements = measurementsFor(task).filter((key) => !task.captures.includes(key));
      const fields = [...task.captures, ...measurements];
      const recorded = new Set(
        facts.filter((fact) => fact.projectId === task.projectId).map((fact) => fact.key),
      );
      const known = facts.filter(
        (fact) => fact.projectId === task.projectId && fields.includes(fact.key),
      );
      return {
        id: task.id,
        projectId: task.projectId,
        projectCode: code,
        projectName: name,
        ...(cancelled ? { projectCancelled: true } : {}),
        templateKey: task.templateKey,
        title: task.title,
        description: task.description,
        stage: task.stage,
        roleKey: task.roleKey,
        assignee:
          task.assigneeUserId && assigneeName
            ? userRefOf(task.assigneeUserId, assigneeName, assigneePhoto)
            : null,
        proposedAssignee: assignment.get(task.id)?.proposedAssignee ?? null,
        outsideTeam: task.outsideTeam,
        status: task.status,
        waitingParty: task.waitingParty,
        startDate: task.startDate,
        dueDate: task.dueDate,
        overdue: !cancelled && task.status !== 'completed' && task.dueDate < today,
        customerVisible: task.customerVisible,
        approval: task.approval,
        reviewer: task.reviewer === 'project_manager' ? 'project_manager' : 'approvers',
        approverNames: approversOf(task, managerUserId),
        ...reviewStateOf(reviews, task.id),
        evidence: task.evidence,
        captures: task.captures,
        captureFields: fields.map((key) =>
          withStructureChoices(
            withPanelRange(factField(key), panelRanges.get(task.projectId)),
            structures.get(task.projectId),
          ),
        ),
        measurements: measurementsFor(task),
        knownFacts: Object.fromEntries(
          known.map((fact) => [fact.key, shownFact(fact.key, fact.value)]),
        ),
        checklist: checklistFor(task).map((item) => ({ ...item, done: recorded.has(item.key) })),
        attachments: attached.map((file) => ({
          id: file.id,
          name: file.name,
          contentType: file.contentType,
          category: file.category,
          sizeBytes: file.sizeBytes,
          createdAt: file.createdAt.toISOString(),
        })),
        missingEvidence:
          task.status === 'completed' ? [] : missingEvidence(task, attached, recorded),
        blockedBy: [
          ...deps
            .filter((dep) => dep.taskId === task.id && dep.status !== 'completed')
            .map((dep) => dep.title),
          ...changes,
          ...[assignment.get(task.id)?.budgetBlock ?? ''].filter(Boolean),
        ],
        changeBlockers: changes,
        ...ownershipSignals(task, {
          deps,
          dependents,
          setters,
          freshness,
          today,
          waitingPayments: waiting,
          urgentChain: chain,
        }),
        completedAt: task.completedAt?.toISOString() ?? null,
      };
    },
  );
}
