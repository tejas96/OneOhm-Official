import { Inject, Injectable } from '@nestjs/common';
import type { Discom, DiscomInput, RateCardSettings, RateCardValues } from '@oneohm/api-contracts';
import { discoms, products, quotations, rateCards, STARTER_RATE_CARD_NAME } from '@oneohm/database';
import { type CostingCard, toCostingCard } from '@oneohm/domain';
import { and, desc, eq, inArray, isNotNull, ne, sql } from 'drizzle-orm';
import { recordAudit } from '../../common/audit';
import type { Actor } from '../../common/auth/actor';
import { conflict, invalid, notFound } from '../../common/http/errors';
import { definedOnly, type Patch } from '../../common/patch';
import { DATABASE, type Database, ENVIRONMENT } from '../../config/core.module';
import type { Environment } from '../../config/environment';
import { quotesBrokenBy } from './rate-card-use';
import { rateProductProblem } from './rate-products';
import { assertStructureKindsKept } from './structure-kinds';

const OWN_RATE_CARD_NAME = 'OneOhm rate card';

const withoutStamps = <T extends { createdAt: Date; updatedAt: Date }>({
  createdAt: _created,
  updatedAt: _updated,
  ...row
}: T) => row;

/**
 * Settings → Catalog & rates: DISCOMs and the rate card (PRD 3.9, 7.2); products and subsidy
 * rules have their own services. Every change is audited; accepted quotations keep their
 * own snapshot.
 */
@Injectable()
export class CatalogAdminService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(ENVIRONMENT) private readonly env: Environment,
  ) {}

  async createDiscom(actor: Actor, input: DiscomInput): Promise<Discom> {
    const [taken] = await this.db
      .select({ id: discoms.id })
      .from(discoms)
      .where(eq(discoms.code, input.code))
      .limit(1);
    if (taken) throw conflict('A DISCOM with this code already exists.', 'duplicate_discom');
    const [row] = await this.db.insert(discoms).values(input).returning();
    if (!row) throw new Error('DISCOM insert returned nothing.');
    await recordAudit(this.db, actor.userId, 'discom.created', 'discom', row.id, { ...input });
    return withoutStamps(row);
  }

  async updateDiscom(actor: Actor, id: string, patch: Patch<DiscomInput>): Promise<Discom> {
    if (patch.code) {
      const [taken] = await this.db
        .select({ id: discoms.id })
        .from(discoms)
        .where(and(eq(discoms.code, patch.code), ne(discoms.id, id)))
        .limit(1);
      if (taken) throw conflict('A DISCOM with this code already exists.', 'duplicate_discom');
    }
    const changes = definedOnly(patch);
    const [row] = await this.db
      .update(discoms)
      .set({ ...changes, updatedAt: new Date() })
      .where(eq(discoms.id, id))
      .returning();
    if (!row) throw notFound('That DISCOM');
    await recordAudit(this.db, actor.userId, 'discom.updated', 'discom', id, changes);
    return withoutStamps(row);
  }

  async rateCard(): Promise<RateCardSettings> {
    const [row] = await this.db
      .select()
      .from(rateCards)
      .orderBy(desc(rateCards.updatedAt))
      .limit(1);
    if (!row) throw notFound('The rate card');
    const rates = toCostingCard(row.rates);
    return {
      name: row.name,
      starter: row.name === STARTER_RATE_CARD_NAME,
      version: row.version,
      updatedAt: row.updatedAt.toISOString(),
      rates: {
        ...rates,
        discountApprovalBp: rates.discountApprovalBp ?? this.env.DISCOUNT_APPROVAL_BP,
      } as RateCardValues,
    };
  }

  /**
   * `cardVersion` is the version the person opened: an older one is refused before anything
   * else is checked, so two people never overwrite each other's prices.
   */
  async updateRateCard(
    actor: Actor,
    rates: RateCardValues,
    cardVersion?: number,
  ): Promise<RateCardSettings> {
    await this.db.transaction(async (tx) => {
      const [row] = await tx
        .select({ id: rateCards.id, version: rateCards.version })
        .from(rateCards)
        .orderBy(desc(rateCards.updatedAt))
        .limit(1)
        .for('update');
      if (!row) throw notFound('The rate card');
      if (cardVersion !== undefined && cardVersion !== row.version)
        throw conflict('Someone else changed the rate card. Reload and try again.', 'stale');
      await this.assertRateProducts(rates);
      assertStructureKindsKept((await this.rateCard()).rates, rates);
      await this.assertOpenQuotesKept(rates);
      // A linked product's GST is read from the catalog when pricing, never stored here.
      const saved = {
        ...rates,
        rateLines: rates.rateLines.map(({ taxRateBp: _tax, ...line }) => line),
      };
      await tx
        .update(rateCards)
        .set({
          name: OWN_RATE_CARD_NAME,
          rates: saved,
          version: sql`${rateCards.version} + 1`,
          updatedAt: new Date(),
        })
        .where(eq(rateCards.id, row.id));
      await recordAudit(tx, actor.userId, 'rate_card.updated', 'rate_card', row.id, { ...rates });
    });
    // After the commit: `rateCard` reads on another connection.
    return this.rateCard();
  }

  /** Every product a rate line names must be in the catalog, in use and fit the line. */
  private async assertRateProducts(rates: RateCardValues): Promise<void> {
    const ids = [...new Set(rates.rateLines.flatMap((line) => line.productId ?? []))];
    if (ids.length === 0) return;
    const found = await this.db
      .select({
        id: products.id,
        active: products.active,
        category: products.category,
        unit: products.unit,
      })
      .from(products)
      .where(inArray(products.id, ids));
    const problem = rateProductProblem(rates.rateLines, found);
    if (!problem) return;
    const unit = found.find(
      (product) => product.id === rates.rateLines[problem.index]?.productId,
    )?.unit;
    const [message, box] = {
      missing: ['A rate names a product that is not in the catalog.', 'Pick the product again.'],
      archived: [
        'A rate is linked to an archived product.',
        'Pick a product that is in use, or unlink it.',
      ],
      category: [
        'A rate is linked to a product of another kind.',
        'Pick a product of the same kind.',
      ],
      unit: [
        'A rate and its product are counted in different units.',
        `The product is counted in ${unit}. Use the same unit.`,
      ],
    }[problem.reason] as [string, string];
    throw invalid(message, { [`rateLines.${problem.index}.productId`]: box });
  }

  /** Draft and sent quotes must still price: a rate their detail names cannot go. */
  private async assertOpenQuotesKept(rates: RateCardValues): Promise<void> {
    const open = await this.db
      .select({ number: quotations.number, costing: quotations.costing })
      .from(quotations)
      .where(and(inArray(quotations.status, ['draft', 'sent']), isNotNull(quotations.costing)));
    if (open.length === 0) return;
    const current = toCostingCard((await this.rateCard()).rates);
    const broken = quotesBrokenBy(current, rates as CostingCard, open);
    if (broken.length === 0) return;
    throw conflict(
      `${broken.length === 1 ? '1 open quote uses' : `${broken.length} open quotes use`} a rate you removed or changed (${broken.slice(0, 5).join(', ')}). Edit those quotes first, or keep the rate.`,
      'rate_in_use',
    );
  }
}
