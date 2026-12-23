import { Inject, Injectable } from '@nestjs/common';
import type { ReportStatus } from '@oneohm/api-contracts';
import { projectActivities, projectFacts, projects } from '@oneohm/database';
import { factLabel, factProblems, KNOWN_FACT_KEYS, shownFact, withoutMasked } from '@oneohm/domain';
import { and, eq, inArray } from 'drizzle-orm';
import { recordAudit } from '../../common/audit';
import { type Actor, assertCan } from '../../common/auth/actor';
import { invalid, notFound } from '../../common/http/errors';
import { projectFactChoices } from '../../common/read-models/structure-choices';
import { DATABASE, type Database, ENVIRONMENT } from '../../config/core.module';
import type { Environment } from '../../config/environment';
import { type FieldCipher, peopleCipher } from '../people/identity/field-cipher';
import { disagreements, openFact, saveFact } from '../projects/project-facts';
import { serialProblems } from '../projects/serial-check';
import { ReportArchiveService } from './report-archive.service';
import { ReportFormatsStore } from './report-formats.store';
import { ReportStatusService } from './report-status.service';

/** The audit trail keeps a secret (Aadhaar) masked, like every screen. */
const mask = (key: string, value: string | null) => (value ? shownFact(key, value) : value);

/**
 * Report details recorded from the reports card (PRD 3.18): what a task finished before
 * it asked for them, or a correction. Each change is audited with the old value, and
 * the reports are saved again by themselves.
 */
@Injectable()
export class ReportFactsService {
  private readonly cipher: FieldCipher;

  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly statuses: ReportStatusService,
    private readonly archive: ReportArchiveService,
    private readonly formats: ReportFormatsStore,
    @Inject(ENVIRONMENT) env: Environment,
  ) {
    this.cipher = peopleCipher(env);
  }

  async record(
    actor: Actor,
    projectId: string,
    input: Readonly<Record<string, string>>,
  ): Promise<ReportStatus[]> {
    assertCan(actor, 'reports.generate');
    const [project] = await this.db
      .select({ id: projects.id })
      .from(projects)
      .where(eq(projects.id, projectId));
    if (!project) throw notFound('That project');
    const entries = Object.entries(withoutMasked(input))
      .map(([key, value]) => [key, value.trim()] as const)
      .filter(([, value]) => value !== '');
    // Any detail a recorded fact or some DISCOM's format prints (Settings → DISCOMs).
    const known = new Set([
      ...KNOWN_FACT_KEYS,
      ...(await this.formats.definitions()).flatMap((definition) => definition.required),
    ]);
    const unknown = entries.filter(([key]) => !known.has(key));
    if (unknown.length > 0)
      throw invalid(
        'These are not report details.',
        Object.fromEntries(unknown.map(([key]) => [key, 'Not a report detail.'])),
      );
    if (entries.length === 0) throw invalid('Fill in at least one detail.');
    const typed = Object.fromEntries(entries);
    const misfits = {
      ...(await disagreements(this.db, projectId, typed)),
      ...factProblems(typed, await projectFactChoices(this.db, projectId)),
      ...(await serialProblems(this.db, projectId, typed)),
    };
    if (Object.keys(misfits).length > 0)
      throw invalid('Some details are not in the right form.', misfits);
    const keys = entries.map(([key]) => key);
    const before = await this.db
      .select({
        key: projectFacts.key,
        value: projectFacts.value,
        valueEnc: projectFacts.valueEnc,
      })
      .from(projectFacts)
      .where(and(eq(projectFacts.projectId, projectId), inArray(projectFacts.key, keys)));
    const old = new Map(before.map((row) => [row.key, openFact(row, this.cipher)]));
    const changed = entries.filter(([key, value]) => old.get(key) !== value);
    if (changed.length > 0) await this.save(actor, projectId, changed, old);
    this.archive.refreshLater(projectId, actor.userId);
    return this.statuses.statuses(projectId);
  }

  private async save(
    actor: Actor,
    projectId: string,
    changed: readonly (readonly [string, string])[],
    old: ReadonlyMap<string, string>,
  ) {
    await this.db.transaction(async (tx) => {
      for (const [key, value] of changed) {
        await saveFact(tx, { projectId, key, value }, this.cipher);
      }
      const labels = changed.map(([key]) => factLabel(key));
      await tx.insert(projectActivities).values({
        projectId,
        kind: 'report',
        message: `Report details recorded: ${labels.join(', ')}.`,
        userId: actor.userId,
      });
      await recordAudit(tx, actor.userId, 'report.facts_recorded', 'project', projectId, {
        changes: changed.map(([key, value]) => ({
          key,
          before: mask(key, old.get(key) ?? null),
          after: mask(key, value),
        })),
      });
    });
  }
}
