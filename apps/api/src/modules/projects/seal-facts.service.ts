import { Inject, Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { projectFacts } from '@oneohm/database';
import { SECRET_FACTS, shownFact } from '@oneohm/domain';
import { and, eq, inArray } from 'drizzle-orm';
import { DATABASE, type Database, ENVIRONMENT } from '../../config/core.module';
import type { Environment } from '../../config/environment';
import { type FieldCipher, peopleCipher } from '../people/identity/field-cipher';
import { factColumns } from './project-facts';

/**
 * On start, seals secret facts still saved in plain text: written before they were sealed, or
 * by an older release after a roll back (over an older sealed value, which is then replaced).
 * A migration cannot do it, as the key is the API's. Running it again changes nothing.
 */
@Injectable()
export class SealFactsService implements OnApplicationBootstrap {
  private readonly logger = new Logger('ProjectFacts');
  private readonly cipher: FieldCipher;

  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(ENVIRONMENT) env: Environment,
  ) {
    this.cipher = peopleCipher(env);
  }

  async onApplicationBootstrap(): Promise<void> {
    try {
      const secret = await this.db
        .select()
        .from(projectFacts)
        .where(inArray(projectFacts.key, [...SECRET_FACTS]));
      const plain = secret.filter(({ key, value }) => shownFact(key, value) !== value);
      for (const { projectId, key, value } of plain)
        await this.db
          .update(projectFacts)
          .set(factColumns(key, value, this.cipher))
          // Only if nobody changed it meanwhile.
          .where(
            and(
              eq(projectFacts.projectId, projectId),
              eq(projectFacts.key, key),
              eq(projectFacts.value, value),
            ),
          );
      if (plain.length > 0) this.logger.log(`Sealed ${plain.length} secret project facts.`);
    } catch (error) {
      this.logger.error(`Sealing facts failed: ${error instanceof Error ? error.message : error}`);
    }
  }
}
