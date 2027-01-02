import type { QuotationInput } from '@oneohm/api-contracts';
import { type DatabaseExecutor, quotationLines, quotations } from '@oneohm/database';
import { and, desc, eq, isNotNull } from 'drizzle-orm';
import type { Actor } from '../../common/auth/actor';
import { seesCost } from './quotation-access';

type Extra = NonNullable<QuotationInput['extras']>[number];
export interface KnownCost {
  readonly kind: string | null;
  readonly description: string;
  readonly unitPricePaise: number;
  readonly unitCostPaise: number;
}

/** The costs put back on typed lines that are the same as before; other lines stay as sent. */
export const withKnownCosts = (extras: readonly Extra[], known: readonly KnownCost[]): Extra[] =>
  extras.map((extra) => {
    const same = known.find(
      (line) =>
        line.kind === extra.kind &&
        line.description === extra.description &&
        line.unitPricePaise === extra.unitPricePaise,
    );
    return same && !extra.productId && extra.unitCostPaise === 0
      ? { ...extra, unitCostPaise: same.unitCostPaise }
      : extra;
  });

/**
 * Someone who may not see costs gets hand-added lines with cost 0, and sends that 0 back
 * when they revise the quotation. The cost of the home's last quotation is kept, so the
 * margin stays right.
 */
export async function keepHiddenCosts<
  T extends Pick<QuotationInput, 'extras'> & { readonly propertyId?: string | null | undefined },
>(db: DatabaseExecutor, actor: Actor, input: T): Promise<T> {
  if (seesCost(actor) || !input.extras?.length || !input.propertyId) return input;
  const [last] = await db
    .select({ id: quotations.id })
    .from(quotations)
    .where(eq(quotations.propertyId, input.propertyId))
    .orderBy(desc(quotations.createdAt))
    .limit(1);
  if (!last) return input;
  const known = await db
    .select({
      kind: quotationLines.extraKind,
      description: quotationLines.description,
      unitPricePaise: quotationLines.unitPricePaise,
      unitCostPaise: quotationLines.unitCostPaise,
    })
    .from(quotationLines)
    .where(and(eq(quotationLines.quotationId, last.id), isNotNull(quotationLines.extraKind)));
  return { ...input, extras: withKnownCosts(input.extras, known) };
}
