import { productFieldProblems, withCategoryFields } from '@oneohm/domain';
import { invalid } from '../../common/http/errors';

type ProductShape = Parameters<typeof productFieldProblems>[0] & {
  readonly category: string;
  readonly wattageWp: number | null;
  readonly ratedW: number | null;
};

/**
 * Panels need a wattage to size systems; inverters and batteries need a rating. The
 * wattage range and performance warranty must agree with the panel (catalog spec §1).
 */
export function assertProductShape(product: ProductShape): void {
  if (product.category === 'panel' && !product.wattageWp) {
    throw invalid('Panels need their wattage.', { wattageWp: 'Add the panel wattage (Wp).' });
  }
  if ((product.category === 'inverter' || product.category === 'battery') && !product.ratedW) {
    throw invalid('Inverters and batteries need their rating.', { ratedW: 'Add the rating (W).' });
  }
  const problems = productFieldProblems(product);
  if (Object.keys(problems).length > 0)
    throw invalid('Check the product specifications.', problems);
}

/**
 * The category-only fields (range, performance years, phase, MPPT, voltage) the saved product
 * holds but its category does not use, set to null so a category change clears them.
 */
export function offCategoryNulls(product: Record<string, unknown> & { category: string }) {
  const { category: _category, ...cleared } = withCategoryFields({ category: product.category });
  return Object.fromEntries(
    Object.keys(cleared)
      .filter((key) => product[key] != null)
      .map((key) => [key, null]),
  );
}
