import { Inject, Injectable, Logger } from '@nestjs/common';
import type { CustomerAadhaarReveal } from '@oneohm/api-contracts';
import { customers, type DatabaseExecutor } from '@oneohm/database';
import { eq } from 'drizzle-orm';
import { recordAudit } from '../../common/audit';
import { type Actor, assertCan } from '../../common/auth/actor';
import { notFound } from '../../common/http/errors';
import { DATABASE, type Database, ENVIRONMENT } from '../../config/core.module';
import type { Environment } from '../../config/environment';
import { type FieldCipher, peopleCipher } from '../people/identity/field-cipher';
import { factColumns } from '../projects/project-facts';
import { aadhaarColumns, openAadhaar, spacedAadhaar } from './customer-aadhaar';

/**
 * A customer's Aadhaar (spec 2026-12-09 §1): saved encrypted with the staff identity key,
 * shown masked, in full only on an audited reveal by customers.identity holders (Admin,
 * Accounts, Liaisoning, Super Admin). Never in search, lists, exports, messages or the app.
 */
@Injectable()
export class CustomerAadhaarService {
  private readonly cipher: FieldCipher;
  private readonly logger = new Logger(CustomerAadhaarService.name);

  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(ENVIRONMENT) env: Environment,
  ) {
    this.cipher = peopleCipher(env);
  }

  /** Saves, changes or (blank) clears it; audited without the number. */
  async save(db: DatabaseExecutor, actor: Actor, customerId: string, typed: string) {
    const columns = aadhaarColumns(typed, this.cipher);
    const [current] = await db
      .select({ sealed: customers.aadhaarEnc })
      .from(customers)
      .where(eq(customers.id, customerId))
      .limit(1);
    if (!current) throw notFound('That customer');
    const before = openAadhaar(current.sealed, this.cipher);
    const after = openAadhaar(columns.aadhaarEnc, this.cipher);
    if (before === after) return;
    await db
      .update(customers)
      .set({ ...columns, updatedAt: new Date() })
      .where(eq(customers.id, customerId));
    await recordAudit(db, actor.userId, 'customer.aadhaar_updated', 'customer', customerId, {
      change: after ? (before ? 'changed' : 'added') : 'removed',
    });
  }

  /** For Convert to customer: a blank leaves a matched customer's saved number alone. */
  async saveIfTyped(db: DatabaseExecutor, actor: Actor, customerId: string, typed?: string) {
    if (typed) await this.save(db, actor, customerId, typed);
  }

  async reveal(actor: Actor, customerId: string): Promise<CustomerAadhaarReveal> {
    assertCan(actor, 'customers.identity');
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .select({ sealed: customers.aadhaarEnc })
        .from(customers)
        .where(eq(customers.id, customerId))
        .limit(1);
      if (!row) throw notFound('That customer');
      await recordAudit(tx, actor.userId, 'customer.aadhaar_revealed', 'customer', customerId, {
        shown: Boolean(row.sealed),
      });
      return { aadhaar: openAadhaar(row.sealed, this.cipher) };
    });
  }

  /** The sealed report fact for a new project; an unreadable number is skipped, not fatal. */
  reportFacts(sealed: string | null) {
    try {
      const digits = openAadhaar(sealed, this.cipher);
      if (!digits) return [];
      const key = 'consumer_aadhaar_number';
      return [{ key, ...factColumns(key, spacedAadhaar(digits), this.cipher) }];
    } catch {
      this.logger.warn('A customer Aadhaar could not be opened; the report fact is left empty.');
      return [];
    }
  }
}
