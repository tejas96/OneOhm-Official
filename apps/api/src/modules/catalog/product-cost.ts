import type { Product } from '@oneohm/api-contracts';
import type { Capability } from '@oneohm/domain';
import { type Actor, can } from '../../common/auth/actor';

/** Who works with buying prices: settings, purchasing, accounts and discount approvers. */
const SEES_COST: readonly Capability[] = [
  'settings.manage',
  'procurement.manage',
  'finance.record_payments',
  'quotations.approve_discount',
];

/**
 * What we pay for a product is for the people above only; everyone else (sales, resellers,
 * crews) gets zeros, as on quotations (PRD 3.9, 4.8). A quotation made without it still
 * uses the real cost: the server takes it from the catalog itself.
 */
export function productsFor(
  actor: Pick<Actor, 'capabilities'>,
  products: readonly Product[],
): Product[] {
  if (SEES_COST.some((capability) => can(actor, capability))) return [...products];
  return products.map((product) => ({ ...product, costPaise: 0 }));
}
