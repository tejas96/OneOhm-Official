import { PRODUCT_LIMITS } from '@oneohm/domain';
import { createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';
import messages from '../../../../messages/en-IN';
import { EFFICIENCY_HINT } from './efficiency-hint';

const t = createTranslator({
  locale: 'en-IN',
  messages,
  namespace: 'settings.products.dialog',
  onError: (error) => {
    throw error;
  },
});

describe('the efficiency example on the product form', () => {
  it.each([
    ['panel', PRODUCT_LIMITS.panelEfficiencyBp],
    ['inverter', PRODUCT_LIMITS.inverterEfficiencyBp],
  ] as const)('is a usual %s efficiency', (category, [low, high]) => {
    const example = Number(/for example (\d+(?:\.\d+)?)/.exec(t(EFFICIENCY_HINT[category]))?.[1]);
    expect(example * 100).toBeGreaterThanOrEqual(low);
    expect(example * 100).toBeLessThanOrEqual(high);
  });
});
