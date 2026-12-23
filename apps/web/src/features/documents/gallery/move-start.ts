import type { DocumentHome } from '@oneohm/api-contracts';
import {
  CUSTOMER_DOCUMENT_CATEGORIES,
  type DocumentCategory,
  isCustomerDocumentCategory,
} from '@oneohm/domain';

/** The "no home" choice, open only to an ID or income paper (the person's). */
export const NO_HOME = 'none';

/** The kinds to choose from: the ones a customer keeps, and the paper's own when it is internal. */
export const kindsFor = (own: DocumentCategory): readonly DocumentCategory[] =>
  isCustomerDocumentCategory(own)
    ? CUSTOMER_DOCUMENT_CATEGORIES
    : [own, ...CUSTOMER_DOCUMENT_CATEGORIES];

/**
 * The home the sheet starts on: the paper's own, "no home" for a person's paper, else the
 * customer's only home. With several, the person must choose.
 */
export function startHome(
  paper: { readonly propertyId: string | null },
  homes: readonly DocumentHome[],
  personal: boolean,
): string {
  if (paper.propertyId) return paper.propertyId;
  const [only, ...others] = homes;
  return !personal && only && others.length === 0 ? only.propertyId : NO_HOME;
}
