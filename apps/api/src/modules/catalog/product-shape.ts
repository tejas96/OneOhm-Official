import { type ProductSpecFields, productShapeProblems, withCategoryFields } from '@oneohm/domain';
import { invalid } from '../../common/http/errors';

const refuse = (problems: Record<string, string>): void => {
  if (Object.keys(problems).length > 0) throw invalid('Check the product.', problems);
};

/** A product on sale has everything its category needs, named together (spec section 3). */
export const assertProductShape = (product: ProductSpecFields): void =>
  refuse(productShapeProblems(product));

/**
 * A product that is not on sale may stay incomplete, so an old one can always be archived,
 * but it cannot lose a box it had: a survey revision still prices archived products.
 */
export function assertShapeKept(saved: ProductSpecFields, next: ProductSpecFields): void {
  const before = productShapeProblems(saved);
  refuse(
    Object.fromEntries(
      Object.entries(productShapeProblems(next)).filter(([field]) => !(field in before)),
    ),
  );
}

/**
 * What a save must change because the product's category does not have it: specifications to
 * null and DCR to false (the column takes no null). Only values that differ are given.
 */
export function offCategoryValues(
  product: Record<string, unknown> & { category: string },
): Record<string, null | false> {
  const { category: _category, ...cleared } = withCategoryFields({ category: product.category });
  return Object.fromEntries(
    Object.entries(cleared as Record<string, null | false>).filter(
      ([key, value]) => (product[key] ?? value) !== value,
    ),
  );
}
