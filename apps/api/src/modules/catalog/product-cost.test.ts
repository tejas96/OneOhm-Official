import type { Product } from '@oneohm/api-contracts';
import { DEFAULT_ROLES } from '@oneohm/domain';
import { describe, expect, it } from 'vitest';
import { productsFor } from './product-cost';

const panel = { id: 'p', pricePaise: 15_000_00, costPaise: 12_000_00 } as Product;
const costFor = (key: string) => {
  const role = DEFAULT_ROLES.find((one) => one.key === key);
  return productsFor({ capabilities: new Set(role?.capabilities) }, [panel])[0]?.costPaise;
};

describe('buying prices', () => {
  it('reach only the people who work with them (QA A-90)', () => {
    for (const key of ['admin', 'super_admin', 'accounts', 'procurement'])
      expect(costFor(key), key).toBe(12_000_00);
    for (const key of ['reseller', 'ic_partner', 'sales', 'marketing', 'store', 'dispatch', 'hr'])
      expect(costFor(key), key).toBe(0);
  });

  it('leaves the selling price alone', () => {
    expect(productsFor({ capabilities: new Set() }, [panel])[0]?.pricePaise).toBe(15_000_00);
  });
});
