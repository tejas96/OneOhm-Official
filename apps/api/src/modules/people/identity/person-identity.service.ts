import { Inject, Injectable } from '@nestjs/common';
import type { PersonIdentity, PersonIdentityInput } from '@oneohm/api-contracts';
import { type DatabaseExecutor, personIdentity, users } from '@oneohm/database';
import { IDENTITY_PROBLEM_TEXT, identityProblems, SUPER_ADMIN_ROLE_KEY } from '@oneohm/domain';
import { eq } from 'drizzle-orm';
import { recordAudit } from '../../../common/audit';
import { type Actor, assertCan } from '../../../common/auth/actor';
import { forbidden, invalid, notFound } from '../../../common/http/errors';
import { userRefOf } from '../../../common/photo-url';
import { DATABASE, type Database, ENVIRONMENT } from '../../../config/core.module';
import type { Environment } from '../../../config/environment';
import { type FieldCipher, peopleCipher } from './field-cipher';
import {
  changedKinds,
  type IdentityRow,
  identityColumns,
  maskedIdentity,
  revealedIdentity,
} from './identity-view';

/**
 * A person's Aadhaar, PAN, GSTIN and salary bank account (spec 2026-12-07). Only
 * people.identity holders (HR, Accounts, Admin, Super Admin) see it, masked; the full
 * numbers come only on an explicit reveal. Every reveal and change is audited, never with
 * the numbers. A past member's identity is for the Super Admin only.
 */
@Injectable()
export class PersonIdentityService {
  private readonly cipher: FieldCipher;

  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(ENVIRONMENT) env: Environment,
  ) {
    this.cipher = peopleCipher(env);
  }

  async view(actor: Actor, userId: string): Promise<PersonIdentity> {
    await this.assertAccess(actor, userId);
    const { row, updatedBy } = await this.read(this.db, userId);
    return maskedIdentity(row, { userId, updatedBy });
  }

  async reveal(actor: Actor, userId: string): Promise<PersonIdentity> {
    await this.assertAccess(actor, userId);
    return this.db.transaction(async (tx) => {
      const { row, updatedBy } = await this.read(tx, userId);
      const shown = ['aadhaar', 'pan', 'bankAccount'].filter(
        (_kind, index) => [row?.aadhaarEnc, row?.panEnc, row?.bankAccountEnc][index],
      );
      await recordAudit(tx, actor.userId, 'person.identity_revealed', 'user', userId, { shown });
      return revealedIdentity(row, { userId, updatedBy }, this.cipher);
    });
  }

  async update(actor: Actor, userId: string, input: PersonIdentityInput): Promise<PersonIdentity> {
    await this.assertAccess(actor, userId);
    const { row: before } = await this.read(this.db, userId);
    this.assertValid(input, before);
    const columns = identityColumns(input, this.cipher);
    const changed = changedKinds(columns);
    if (changed.length > 0)
      await this.db.transaction(async (tx) => {
        const values = { ...columns, updatedByUserId: actor.userId, updatedAt: new Date() };
        await tx
          .insert(personIdentity)
          .values({ userId, ...values })
          .onConflictDoUpdate({ target: personIdentity.userId, set: values });
        await recordAudit(tx, actor.userId, 'person.identity_updated', 'user', userId, {
          changed,
        });
      });
    return this.view(actor, userId);
  }

  /** The rules, with the saved PAN and holder name standing in for ones not typed now. */
  private assertValid(input: PersonIdentityInput, before: IdentityRow | undefined): void {
    const pan = input.pan === undefined && before?.panEnc ? this.cipher.open(before.panEnc) : null;
    const problems = identityProblems({
      aadhaar: input.aadhaar,
      pan: input.pan === undefined ? pan : input.pan,
      gstin: input.gstin,
    });
    const fields = Object.fromEntries(
      Object.entries(problems).map(([field, problem]) => [field, IDENTITY_PROBLEM_TEXT[problem]]),
    );
    if (input.bankAccountNumber) {
      const holder = input.bankAccountName === undefined ? before?.bankHolderName : null;
      if (!input.bankAccountName && !holder)
        fields.bankAccountName = 'Enter the name on the bank account.';
    }
    if (Object.keys(fields).length > 0)
      throw invalid(Object.values(fields)[0] ?? 'Check the details.', fields);
  }

  private async assertAccess(actor: Actor, userId: string): Promise<void> {
    assertCan(actor, 'people.identity');
    const [person] = await this.db
      .select({ status: users.status })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (!person) throw notFound('That person');
    if (person.status === 'inactive' && !actor.roleKeys.includes(SUPER_ADMIN_ROLE_KEY))
      throw forbidden("Only the Super Admin sees a past member's identity and bank.");
  }

  private async read(db: DatabaseExecutor, userId: string) {
    const [found] = await db
      .select({ row: personIdentity, by: users })
      .from(personIdentity)
      .leftJoin(users, eq(users.id, personIdentity.updatedByUserId))
      .where(eq(personIdentity.userId, userId))
      .limit(1);
    const by = found?.by;
    return {
      row: found?.row,
      updatedBy: by ? userRefOf(by.id, by.fullName, by.avatarDocumentId) : null,
    };
  }
}
