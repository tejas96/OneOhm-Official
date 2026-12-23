import { type DatabaseExecutor, projectFacts } from '@oneohm/database';
import { factSetProblems, isSecretFact, shownFact } from '@oneohm/domain';
import { and, eq, inArray } from 'drizzle-orm';
import type { FieldCipher } from '../people/identity/field-cipher';

/** The saved columns for a fact: a secret one is sealed and only its masked form is plain. */
export const factColumns = (key: string, value: string, cipher: FieldCipher) => ({
  value: shownFact(key, value),
  valueEnc: isSecretFact(key) && value !== '' ? cipher.seal(value) : null,
});

/** A fact's full value, for the report that prints it. Rows from before sealing are plain. */
export const openFact = (
  row: { readonly value: string; readonly valueEnc: string | null },
  cipher: FieldCipher,
): string => (row.valueEnc ? cipher.open(row.valueEnc) : row.value);

/** Records a fact, over any earlier value. */
export async function saveFact(
  db: DatabaseExecutor,
  fact: { projectId: string; key: string; value: string; capturedByTaskId?: string | null },
  cipher: FieldCipher,
): Promise<void> {
  const { projectId, key, value, capturedByTaskId } = fact;
  const columns = factColumns(key, value, cipher);
  await db
    .insert(projectFacts)
    .values({ projectId, key, ...columns, capturedByTaskId: capturedByTaskId ?? null })
    .onConflictDoUpdate({
      target: [projectFacts.projectId, projectFacts.key],
      set: {
        ...columns,
        updatedAt: new Date(),
        ...(capturedByTaskId === undefined ? {} : { capturedByTaskId }),
      },
    });
}

/** Facts that are checked against each other when one of them is typed. */
const COMPARED = [
  'module_count',
  'module_serial_numbers',
  'roof_length_m',
  'roof_width_m',
  'land_length_m',
  'land_width_m',
  'shadow_free_area_sqm',
];

/** Facts that disagree with each other or with what the project knows, by the box to fix. */
export async function disagreements(
  db: DatabaseExecutor,
  projectId: string,
  typed: Readonly<Record<string, string>>,
): Promise<Record<string, string>> {
  if (!COMPARED.some((key) => typed[key]?.trim())) return {};
  const rows = await db
    .select({ key: projectFacts.key, value: projectFacts.value })
    .from(projectFacts)
    .where(and(eq(projectFacts.projectId, projectId), inArray(projectFacts.key, COMPARED)));
  return factSetProblems(typed, Object.fromEntries(rows.map((row) => [row.key, row.value])));
}

/** The keys of what the project already recorded. */
export async function knownFactKeys(db: DatabaseExecutor, projectId: string): Promise<Set<string>> {
  const known = await db
    .select({ key: projectFacts.key })
    .from(projectFacts)
    .where(eq(projectFacts.projectId, projectId));
  return new Set(known.map((fact) => fact.key));
}
