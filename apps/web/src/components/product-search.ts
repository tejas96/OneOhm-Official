'use client';

import type { Product } from '@oneohm/api-contracts';
import type { SearchOption } from '@oneohm/design-system/web';
import { useTranslations } from 'next-intl';

/** Catalog names as people say them; the starter catalog has no real brand yet. */
export const catalogName = (product: Pick<Product, 'brand' | 'name'>) =>
  product.brand && product.brand !== 'Starter catalog'
    ? `${product.brand} ${product.name}`
    : product.name;

/**
 * Search options for catalog products: the name shown, SKU, brand and model number found by
 * search too, and an optional second line (rating, DCR).
 */
export function productOptions(
  products: readonly Product[],
  describe?: (product: Product) => string | undefined,
): SearchOption<string>[] {
  return products.map((product) => {
    const description = describe?.(product);
    return {
      value: product.id,
      label: catalogName(product),
      ...(description ? { description } : {}),
      keywords: [product.sku, product.brand, product.modelNumber].filter(Boolean).join(' '),
    };
  });
}

/** The words every product search box uses. Spread them onto a SearchSelect. */
export function useSearchWords() {
  const t = useTranslations('productSearch');
  return {
    placeholder: t('choose'),
    searchPlaceholder: t('placeholder'),
    emptyText: t('empty'),
    moreText: t('more', { shown: '{shown}', total: '{total}' }),
  };
}

/** A picker's second line with the product's description after it, as a hint for sales. */
export const withHint = (product: Product, line: string | undefined): string | undefined =>
  [line, product.description?.trim()].filter(Boolean).join(' — ') || undefined;

const thousands = (value: number, unit: string) =>
  `${(value / 1000).toLocaleString('en-IN', { maximumFractionDigits: 2 })} ${unit}`;

/** A battery in a picker or list: "5 kW · 10 kWh", or the part that is known. */
export const batteryLine = (product: Pick<Product, 'ratedW' | 'capacityWh'>): string | undefined =>
  [
    product.ratedW ? thousands(product.ratedW, 'kW') : null,
    product.capacityWh ? thousands(product.capacityWh, 'kWh') : null,
  ]
    .filter(Boolean)
    .join(' · ') || undefined;
