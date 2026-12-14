import type { Product, ProductInput } from '@oneohm/api-contracts';
import {
  asUnit,
  CATEGORY_UNITS,
  isProductCategory,
  type LineCategory,
  type ProductCategory,
  productShapeProblems,
  type WarnedProduct,
  withCategoryFields,
} from '@oneohm/domain';

/** The product form while a person fills it: what they did not choose yet is null. */
export type ProductDraft = Omit<
  ProductInput,
  'category' | 'dcr' | 'pricePaise' | 'costPaise' | 'taxRateBp'
> & {
  /** A service product from before goods-only keeps its category. */
  readonly category: LineCategory;
  readonly dcr: boolean | null;
  readonly pricePaise: number | null;
  /** Null when it was never set; stored as 0. */
  readonly costPaise: number | null;
  readonly taxRateBp: number | null;
};

const NO_SPECS = {
  wattageWp: null,
  minWattageWp: null,
  maxWattageWp: null,
  performanceWarrantyYears: null,
  ratedW: null,
  capacityWh: null,
  phase: null,
  mpptCount: null,
  voltage: null,
  technology: null,
  efficiencyBp: null,
  warrantyYears: null,
} as const;

/** Panels and inverters all carry 5% GST today; for other goods the person chooses. */
const usualGst = (category: ProductCategory): number | null =>
  category === 'panel' || category === 'inverter' ? 500 : null;

export const BLANK_DRAFT: ProductDraft = {
  ...NO_SPECS,
  sku: '',
  name: '',
  brand: '',
  category: 'panel',
  unit: CATEGORY_UNITS.panel[0] ?? 'nos',
  dcr: null,
  pricePaise: null,
  costPaise: null,
  taxRateBp: usualGst('panel'),
  hsnSac: null,
  modelNumber: null,
  description: null,
  active: true,
};

export function draftFrom(product: Product): ProductDraft {
  const { id: _id, datasheet: _sheet, version: _version, ...values } = product;
  return {
    ...BLANK_DRAFT,
    ...values,
    unit: asUnit(product.unit),
    costPaise: product.costPaise === 0 ? null : product.costPaise,
  };
}

/**
 * Another category: its usual unit and GST, and no value or HSN code of the old one, because the same
 * box can mean something else (a panel's technology is not an inverter's type). Back on
 * the category of the `saved` product, that product's details return.
 */
export function changeCategory(
  draft: ProductDraft,
  category: ProductCategory,
  saved?: Product | null,
): ProductDraft {
  if (category === draft.category) return draft;
  const home = saved?.category === category ? draftFrom(saved) : null;
  const specs = home
    ? Object.fromEntries(Object.keys(NO_SPECS).map((key) => [key, home[key as keyof ProductDraft]]))
    : NO_SPECS;
  return {
    ...draft,
    ...specs,
    category,
    dcr: home ? home.dcr : null,
    unit: home ? home.unit : (CATEGORY_UNITS[category][0] ?? 'nos'),
    taxRateBp: home ? home.taxRateBp : usualGst(category),
    // A product's own code prints on tax invoices: a cable must not carry a panel's.
    hsnSac: home ? home.hsnSac : null,
  };
}

/** Everything to fill before a save, by box and together. A product off sale needs less. */
export function draftProblems(draft: ProductDraft): Record<string, string> {
  const problems: Record<string, string> = draft.active ? productShapeProblems(draft) : {};
  if (!draft.name.trim()) problems.name = 'Add the name.';
  if (!draft.brand.trim()) problems.brand = 'Add the brand.';
  if (!draft.sku.trim()) problems.sku = 'Add a SKU.';
  if (draft.active && !draft.pricePaise) problems.pricePaise = 'Add the selling price.';
  if (draft.category === 'panel' && draft.dcr === null) problems.dcr = 'Choose DCR or Non-DCR.';
  if (draft.taxRateBp === null) problems.taxRateBp = 'Choose the GST.';
  return problems;
}

function valuesOf(draft: ProductDraft): Omit<ProductInput, 'category'> {
  const { category: _category, ...values } = withCategoryFields(draft);
  return {
    ...values,
    dcr: values.dcr ?? false,
    pricePaise: values.pricePaise ?? 0,
    costPaise: values.costPaise ?? 0,
    taxRateBp: values.taxRateBp ?? 0,
  };
}

export function createBody(draft: ProductDraft): ProductInput {
  if (!isProductCategory(draft.category)) throw new Error('Services are priced in the rate card.');
  return { ...valuesOf(draft), category: draft.category };
}

/** The category goes along only when it changed; the version lets the API see a clash. */
export function updateBody(
  draft: ProductDraft,
  product: Product,
): Partial<ProductInput> & { version?: number | undefined } {
  const moved = draft.category !== product.category && isProductCategory(draft.category);
  return {
    ...valuesOf(draft),
    ...(moved ? { category: draft.category } : {}),
    version: product.version,
  };
}

/** The draft as the warnings read it; the id keeps a product from being its own copy. */
export const warnedDraft = (draft: ProductDraft, product: Product | null): WarnedProduct => ({
  ...draft,
  id: product?.id,
});
