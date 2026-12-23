import type { CardWarning, CardWarningCode } from '@oneohm/domain';
import { createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';
import messages from '../../../../messages/en-IN';
import { cardWarningMessages } from './card-warning-text';

const t = createTranslator({
  locale: 'en-IN',
  messages,
  namespace: 'costing.warnings',
  onError: (error) => {
    throw error;
  },
});
const say = (code: CardWarningCode, label: string) =>
  cardWarningMessages([{ code, label, basis: '' } satisfies CardWarning], t)[0];

describe('the sentence of each rate card warning', () => {
  it('names the rate, the site type or the number', () => {
    expect(say('zero_price', 'DC cable')).toBe(
      'DC cable is ₹0. Quotations will not charge for it.',
    );
    expect(say('zero_structure', 'Tin shed')).toBe('The structure for Tin shed is ₹0 per kW.');
    expect(say('below_cost', 'Rail')).toBe('Rail sells below its cost.');
    expect(say('double_labour', 'Tin shed')).toBe(
      'Tin shed has a crew, and installation is also charged per kW. Labour is counted twice.',
    );
    expect(say('margin_no_cost', 'Rail')).toBe(
      'Rail has no cost. With “cost plus margin”, quotations will be refused.',
    );
    expect(say('margin_products', '104')).toBe(
      '104 products have no cost. With “cost plus margin”, quotations that use them will be refused.',
    );
    expect(say('margin_products', '1')).toBe(
      '1 product has no cost. With “cost plus margin”, quotations that use it will be refused.',
    );
    expect(say('duplicate_name', 'Rail')).toBe('Two rates have the name Rail.');
    expect(say('discount_limit', '100%')).toBe('A discount up to 100% needs no approval.');
    expect(say('zero_gst', 'goods')).toBe('GST is 0% for goods.');
    expect(say('parts_take_over', 'Shed')).toBe(
      'Shed now has parts. Quotations will use only its parts, not its price per kW.',
    );
  });
});
