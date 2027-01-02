import type { Product } from '@oneohm/api-contracts';
import type { PickerOption } from '@oneohm/mobile-ui';
import { COMMON } from '@/copy/common';
import { QUOTE } from '@/copy/quote';

/** Watts as people say them: "5 kW", "10.24 kWh". */
export const thousands = (value: number, unit: string) =>
  `${Number((value / 1000).toFixed(2)).toLocaleString('en-IN')} ${unit}`;

export const productName = (product: { readonly brand: string; readonly name: string }) =>
  product.brand && product.brand !== 'Starter catalog'
    ? `${product.brand} ${product.name}`
    : product.name;

/** Catalog products as search options: name shown, SKU, brand and model number searchable. */
export function productOptions(
  products: readonly Product[],
  describe?: (product: Product) => string | undefined,
): PickerOption<string>[] {
  return products.map((product) => ({
    value: product.id,
    label: productName(product),
    description: describe?.(product),
    keywords: [product.sku, product.brand, product.modelNumber].filter(Boolean).join(' '),
  }));
}

export const SEARCH_WORDS = { ...QUOTE.search, close: COMMON.close };
