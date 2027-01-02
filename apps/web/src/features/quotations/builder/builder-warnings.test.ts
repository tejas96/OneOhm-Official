import type { Product } from '@oneohm/api-contracts';
import { describe, expect, it } from 'vitest';
import { EMPTY_BUILDER, toInput } from './builder-state';
import { withSuggestions } from './builder-suggestions';
import { systemWarnings } from './builder-warnings';

const product = (over: Partial<Product>) =>
  ({ active: true, pricePaise: 100, name: 'x', sku: 'x', phase: 'single', ...over }) as Product;
const inverter = (id: string, kw: number, over: Partial<Product> = {}) =>
  product({
    id,
    name: id,
    ratedW: kw * 1000,
    pricePaise: kw * 1000,
    technology: 'On-grid',
    ...over,
  });
const catalog = {
  panels: [product({ id: 'p500', wattageWp: 500, dcr: true })],
  inverters: [
    inverter('grid-3', 3),
    inverter('grid-3-three', 3, { phase: 'three', pricePaise: 9000 }),
    inverter('hybrid-3', 3, { technology: 'Hybrid', pricePaise: 50_000 }),
    inverter('kit Storage 5kwh', 3, { technology: 'Hybrid', pricePaise: 40_000 }),
  ],
};
const site = { phase: 'single', sanctionedLoadW: 5000 } as const;
const state = {
  ...EMPTY_BUILDER,
  propertyId: 'site',
  targetKw: '3',
  panelProductId: 'p500',
  inverters: [{ productId: 'grid-3', quantity: '1' }],
};
const kinds = (over: Partial<typeof state> = {}, at: Parameters<typeof systemWarnings>[2] = site) =>
  systemWarnings({ ...state, ...over }, catalog, at).map((warning) => warning.kind);
const rows = (productId: string, quantity = '1') => ({ inverters: [{ productId, quantity }] });

describe('systemWarnings', () => {
  it('says nothing about a system that fits', () => {
    expect(kinds()).toEqual([]);
    expect(kinds({}, undefined)).toEqual([]);
  });

  it('warns about the load, the phase and the inverter size', () => {
    expect(kinds({ targetKw: '6' })).toEqual(['overLoad', 'tooSmall']);
    expect(kinds(rows('grid-3', '2'))).toEqual(['tooLarge']);
    expect(kinds(rows('grid-3-three'))).toEqual(['phaseMismatch']);
  });

  it('warns about the battery of a hybrid system', () => {
    const hybrid = { systemType: 'hybrid' } as const;
    expect(kinds({ ...hybrid, batteryProductId: 'b' })).toEqual(['gridOnly']);
    expect(kinds({ ...hybrid, ...rows('hybrid-3') })).toEqual(['noBattery']);
    expect(kinds({ ...hybrid, ...rows('hybrid-3'), batteryProductId: 'b' })).toEqual([]);
    expect(kinds({ ...hybrid, ...rows('kit Storage 5kwh') })).toEqual([]);
    expect(kinds({ ...hybrid, ...rows('kit Storage 5kwh'), batteryProductId: 'b' })).toEqual([
      'batteryTwice',
    ]);
  });

  it('forgets the battery when the system goes back to on-grid', () => {
    const back = { batteryProductId: 'b', batteryQuantity: 3 };
    expect(kinds(back)).toEqual([]);
    expect(toInput({ ...state, ...back })).toMatchObject({
      batteryProductId: null,
      batteryQuantity: 1,
    });
  });
});

describe('Auto inverters', () => {
  const auto = (over: Partial<typeof state>, phase: 'single' | 'three' | null = 'single') =>
    withSuggestions({ ...state, panelChosen: true, ...over }, catalog, phase).inverters;

  it('follows the panels, the system type and the phase', () => {
    expect(auto({})).toEqual([{ productId: 'grid-3', quantity: '1' }]);
    expect(auto({ targetKw: '6' })).toEqual([{ productId: 'grid-3', quantity: '2' }]);
    expect(auto({}, 'three')).toEqual([{ productId: 'grid-3-three', quantity: '1' }]);
    expect(auto({ systemType: 'hybrid' })).toEqual([{ productId: 'hybrid-3', quantity: '1' }]);
  });

  it('leaves a hand pick alone', () => {
    const picked = [{ productId: 'hybrid-3', quantity: '4' }];
    expect(auto({ targetKw: '6', inverterChosen: true, inverters: picked })).toBe(picked);
  });
});
