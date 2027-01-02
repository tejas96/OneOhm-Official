import type { GuideInput } from '@oneohm/api-contracts';
import { type DatabaseExecutor, knowledgeFiles, roles } from '@oneohm/database';
import {
  type GuideDraft,
  isVideoType,
  KNOWLEDGE_PICTURE_TYPES,
  MIN_GUIDE_STEPS,
  type PublishProblem,
  publishProblems,
} from '@oneohm/domain';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { invalid } from '../../common/http/errors';

const PROBLEMS: Readonly<Record<PublishProblem, readonly [field: string, words: string]>> = {
  title: ['title', 'Add a title.'],
  department: ['department', 'Pick a department.'],
  summary: ['summary', 'Say in one line what the guide is for.'],
  steps: ['steps', `Add at least ${MIN_GUIDE_STEPS} steps.`],
  step_title: ['steps', 'Give every step a title.'],
};

/** Readers never get a half guide: refused with every gap named. */
export function assertPublishable(draft: GuideDraft): void {
  const problems = publishProblems(draft);
  if (problems.length === 0) return;
  throw invalid(
    'This guide is not ready yet. Fill in what is missing.',
    Object.fromEntries(problems.map((problem) => PROBLEMS[problem])),
  );
}

/** Each key is a role of OneOhm's staff that is still in use. */
export async function checkStaffRoles(
  db: DatabaseExecutor,
  keys: readonly string[],
): Promise<void> {
  if (keys.length === 0) return;
  const known = await db
    .select({ key: roles.key })
    .from(roles)
    .where(and(inArray(roles.key, [...keys]), eq(roles.kind, 'staff'), isNull(roles.archivedAt)));
  if (!keys.every((key) => known.some((role) => role.key === key)))
    throw invalid('Pick who can see it from the list.', { roleKeys: 'Pick roles of staff.' });
}

/**
 * Everything the guide points to is there: roles of staff, and files of the right sort that
 * were not removed. `keep` are roles already on the guide: one archived since may stay.
 */
export async function checkGuideLinks(
  db: DatabaseExecutor,
  input: GuideInput,
  keep: readonly string[] = [],
): Promise<void> {
  await checkStaffRoles(
    db,
    input.roleKeys.filter((key) => !keep.includes(key)),
  );

  const pictures = input.steps.flatMap((step) => step.pictureFileId ?? []);
  const ids = [
    ...new Set([...pictures, ...input.fileIds, ...(input.videoFileId ? [input.videoFileId] : [])]),
  ];
  if (ids.length === 0) return;
  const rows = await db
    .select({ id: knowledgeFiles.id, type: knowledgeFiles.contentType })
    .from(knowledgeFiles)
    .where(and(inArray(knowledgeFiles.id, ids), isNull(knowledgeFiles.archivedAt)));
  const typeOf = new Map(rows.map((row) => [row.id, row.type]));
  const gone = 'This file was removed. Upload it again.';
  if (input.videoFileId && !isVideoType(typeOf.get(input.videoFileId) ?? ''))
    throw invalid(gone, { videoFileId: 'Pick a video.' });
  if (
    !pictures.every((id) =>
      (KNOWLEDGE_PICTURE_TYPES as readonly string[]).includes(typeOf.get(id) ?? ''),
    )
  )
    throw invalid('A step picture was removed. Upload it again.', { steps: 'Pick a picture.' });
  if (!input.fileIds.every((id) => typeOf.has(id))) throw invalid(gone, { fileIds: gone });
}
