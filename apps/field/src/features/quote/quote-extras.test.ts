import { describe, expect, it } from 'vitest';
import { EMPTY_EXTRA_FORM, extraFromForm } from './quote-extras';

describe('extraFromForm', () => {
  it('makes a gift free to the customer and keeps its cost', () => {
    const result = extraFromForm({
      ...EMPTY_EXTRA_FORM,
      description: 'Panel cleaning kit',
      amount: '900',
      cost: '450',
      reason: 'Festive offer',
    });
    expect('line' in result && result.line).toMatchObject({
      unitPricePaise: 0,
      unitCostPaise: 45_000,
    });
  });

  it('charges a gift to the customer only with the switch on, and only with a cost', () => {
    const gift = { ...EMPTY_EXTRA_FORM, description: 'Solar lamp', reason: 'Festive offer' };
    const result = extraFromForm({ ...gift, cost: '6000', addToPrice: true });
    expect('line' in result && result.line).toMatchObject({
      unitPricePaise: 0,
      unitCostPaise: 600_000,
      addToPrice: true,
    });
    const free = extraFromForm({ ...gift, cost: '6000' });
    expect('line' in free && free.line).not.toHaveProperty('addToPrice');
    expect(extraFromForm({ ...gift, addToPrice: true })).toEqual({ problems: ['giftCost'] });
  });

  it('forgets the gift switch on another kind of line', () => {
    const charge = { ...EMPTY_EXTRA_FORM, kind: 'charge', addToPrice: true } as const;
    const result = extraFromForm({ ...charge, description: 'Crane', reason: 'Fourth floor' });
    expect('line' in result && result.line).not.toHaveProperty('addToPrice');
  });

  it('lowers the price with a negative adjustment', () => {
    const result = extraFromForm({
      ...EMPTY_EXTRA_FORM,
      kind: 'adjustment',
      description: 'Round off',
      amount: '350',
      reason: 'Customer asked',
    });
    expect('line' in result && result.line.unitPricePaise).toBe(-35_000);
  });

  it('asks for a reason except on optional items', () => {
    expect(extraFromForm({ ...EMPTY_EXTRA_FORM, kind: 'charge', description: 'Crane' })).toEqual({
      problems: ['reason'],
    });
    const optional = extraFromForm({
      ...EMPTY_EXTRA_FORM,
      kind: 'optional',
      description: 'Wi-Fi stick',
    });
    expect('line' in optional).toBe(true);
  });
});
