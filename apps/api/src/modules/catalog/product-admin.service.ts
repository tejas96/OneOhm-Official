import { Inject, Injectable } from '@nestjs/common';
import type { Product, ProductInput } from '@oneohm/api-contracts';
import { type DatabaseExecutor, products } from '@oneohm/database';
import { and, asc, eq, ne, sql } from 'drizzle-orm';
import { recordAudit } from '../../common/audit';
import type { Actor } from '../../common/auth/actor';
import { conflict, invalid, notFound } from '../../common/http/errors';
import { definedOnly, type Patch } from '../../common/patch';
import { DATABASE, type Database } from '../../config/core.module';
import { CatalogService } from './catalog.service';
import { assertProductShape, assertShapeKept, offCategoryValues } from './product-shape';
import { productInUse } from './product-use';
import { productViews } from './product-view';
import { rateLinesUsing } from './rate-products';

type ProductRow = typeof products.$inferSelect;
/** `version`: the one the form was opened with; left out by tabs older than the check. */
type ProductPatch = Patch<ProductInput> & { readonly version?: number | undefined };

/** Specifications that mean another thing in another category, though both have the box. */
const SHARED_BOXES = ['technology', 'efficiencyBp', 'warrantyYears', 'ratedW'] as const;

/**
 * Settings → Products (PRD 3.5, 7.2). Every change is audited; accepted quotations keep
 * their own snapshot.
 */
@Injectable()
export class ProductAdminService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly catalog: CatalogService,
  ) {}

  async allProducts(): Promise<Product[]> {
    const rows = await this.db
      .select()
      .from(products)
      .orderBy(asc(products.category), asc(products.name));
    return productViews(this.db, rows);
  }

  async createProduct(actor: Actor, input: ProductInput): Promise<Product> {
    await assertSkuFree(this.db, input.sku);
    const values = { ...input, ...offCategoryValues(input) };
    if (values.active) assertProductShape(values);
    const [row] = await this.db.insert(products).values(values).returning();
    if (!row) throw new Error('Product insert returned nothing.');
    await recordAudit(this.db, actor.userId, 'product.created', 'product', row.id, { ...input });
    return this.view(row);
  }

  /**
   * One transaction on the locked row: a save made from an older version is refused, and a
   * quotation that is already being inserted is waited for, so the in-use check sees it.
   */
  async updateProduct(actor: Actor, id: string, patch: ProductPatch): Promise<Product> {
    const row = await this.db.transaction(async (tx) => {
      const [existing] = await tx.select().from(products).where(eq(products.id, id)).for('update');
      if (!existing) throw notFound('That product');
      const changes = changesOf(existing, patch);
      const next = { ...existing, ...changes };
      if (next.sku !== existing.sku) await assertSkuFree(tx, next.sku, id);
      const moved = next.category !== existing.category;
      if (moved || next.unit !== existing.unit || (existing.active && !next.active))
        await this.assertNotOnRateCard(tx, id);
      if (moved && (await productInUse(tx, id))) {
        throw invalid(
          'This product is already used in quotes, orders or stock, so its category cannot change. Add a new product instead.',
          { category: 'Already used. Add a new product instead.' },
        );
      }
      if (next.active) assertOnSale(next);
      else assertShapeKept(existing, next);
      const [saved] = await tx
        .update(products)
        .set({ ...changes, version: sql`${products.version} + 1`, updatedAt: new Date() })
        .where(eq(products.id, id))
        .returning();
      if (!saved) throw notFound('That product');
      await recordAudit(tx, actor.userId, 'product.updated', 'product', id, changes);
      return saved;
    });
    return this.view(row);
  }

  private async view(row: ProductRow): Promise<Product> {
    const [product] = await productViews(this.db, [row]);
    if (!product) throw notFound('That product');
    return product;
  }

  /** A rate line sells it at its price: it stays in use, of the same kind and in the same unit. */
  private async assertNotOnRateCard(db: DatabaseExecutor, id: string): Promise<void> {
    const using = rateLinesUsing((await this.catalog.rateCard(db)).rateLines, id);
    if (using.length === 0) return;
    throw conflict(
      `This product is linked to the rate card (${using.join(', ')}). Unlink it there first.`,
      'product_on_rate_card',
    );
  }
}

/** What the patch changes on the saved product, with the values of another category cleared. */
function changesOf(existing: ProductRow, { version, ...patch }: ProductPatch) {
  if (version !== undefined && version !== existing.version)
    throw conflict('Someone else changed this product. Reload and try again.', 'stale');
  const edited = definedOnly(patch);
  const category = edited.category ?? existing.category;
  // A tab opened before inverters had a type sends it empty: keep what was filled in since.
  if (version === undefined && category === 'inverter' && edited.technology === null)
    delete edited.technology;
  const moved =
    category === existing.category
      ? {}
      : Object.fromEntries(
          SHARED_BOXES.filter((key) => edited[key] === undefined).map((key) => [key, null]),
        );
  const changes = { ...moved, ...edited };
  return { ...changes, ...offCategoryValues({ ...existing, ...changes }) };
}

/** On sale means on new quotations: it needs a price and everything its category asks for. */
function assertOnSale(product: ProductRow): void {
  if (product.pricePaise <= 0)
    throw invalid('A product on sale needs a price.', { pricePaise: 'Add the selling price.' });
  assertProductShape(product);
}

async function assertSkuFree(db: DatabaseExecutor, sku: string, exceptId?: string): Promise<void> {
  const [taken] = await db
    .select({ id: products.id })
    .from(products)
    .where(exceptId ? and(eq(products.sku, sku), ne(products.id, exceptId)) : eq(products.sku, sku))
    .limit(1);
  if (taken) throw conflict('Another product already uses this SKU.', 'duplicate_sku');
}
