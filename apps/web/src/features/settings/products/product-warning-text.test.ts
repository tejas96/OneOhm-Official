import { productWarnings, type WarnedProduct } from '@oneohm/domain';
import { createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';
import messages from '../../../../messages/en-IN';
import { warningMessages } from './product-warning-text';

const t = createTranslator({
  locale: 'en-IN',
  messages,
  namespace: 'settings.products.dialog.warnings',
  // Without this a missing value would only show the key of the sentence.
  onError: (error) => {
    throw error;
  },
});
const say = (product: WarnedProduct, others: WarnedProduct[] = []) =>
  warningMessages(productWarnings(product, others), t);

const panel: WarnedProduct = {
  sku: 'P1',
  name: 'A',
  brand: 'B',
  category: 'panel',
  wattageWp: 610,
  technology: 'TOPCon',
  dcr: true,
  pricePaise: 15_250_00,
  taxRateBp: 500,
};
const inverter: WarnedProduct = {
  sku: 'I1',
  name: 'A',
  brand: 'B',
  category: 'inverter',
  ratedW: 5_000,
  phase: 'single',
  technology: 'On-grid',
  pricePaise: 31_800_00,
  taxRateBp: 500,
};
const battery: WarnedProduct = {
  sku: 'B1',
  name: 'A',
  brand: 'B',
  category: 'battery',
  ratedW: 5_000,
  capacityWh: 10_000,
  taxRateBp: 1_800,
};

describe('the sentence of each product warning', () => {
  it('tells what is unusual, in whole sentences', () => {
    expect(say({ ...panel, pricePaise: 24_00 })).toEqual([
      '₹0.04 per watt is unusual for a panel (usual: ₹10 to ₹45). Type the price of 1 panel.',
    ]);
    expect(say({ ...inverter, pricePaise: 100_00 })).toEqual([
      'This price is unusual for a 5 kW inverter. Type the price of 1 inverter.',
    ]);
    expect(say({ ...inverter, pricePaise: null, phase: 'three', ratedW: 5_000_000 })).toEqual([
      '5000 kW is unusual for one inverter. Type the size in kW.',
    ]);
    expect(say({ ...inverter, pricePaise: null, ratedW: 12_000 })).toEqual([
      'A single-phase inverter of 12 kW is unusual.',
    ]);
    expect(say({ ...battery, capacityWh: 5_000_000 })).toEqual([
      '5000 kWh is unusual for one battery. Type the storage in kWh.',
    ]);
    expect(say({ ...battery, ratedW: 5_000_000 })).toEqual([
      '5000 kW is unusual for one battery. Type the power in kW.',
    ]);
    expect(say({ ...panel, efficiencyBp: 215 })).toEqual(['2.15% efficiency is unusual.']);
    expect(say({ ...panel, costPaise: 16_000_00 })).toEqual([
      'The cost is above the selling price. Each sale loses money.',
    ]);
    expect(say({ ...panel, taxRateBp: 0 })).toEqual(['GST is 0%.']);
    expect(say(panel, [{ ...panel, sku: 'P2' }])).toEqual([
      'This looks the same as the product with SKU P2.',
    ]);
  });

  it('tells where the name disagrees', () => {
    expect(say({ ...panel, name: 'X 550Wp' })).toEqual([
      'The name says 550 Wp, but the size is 610 Wp.',
    ]);
    expect(say({ ...panel, name: 'X Non-DCR' })).toEqual([
      'The name and the DCR choice do not agree.',
    ]);
    expect(say({ ...inverter, name: 'X 3-Phase' })).toEqual([
      'The name and the phase do not agree.',
    ]);
    expect(say({ ...inverter, name: 'X Hybrid' })).toEqual([
      'The name says Hybrid, but the type is On-grid.',
    ]);
    expect(say({ ...panel, name: 'X PERC' })).toEqual([
      'The name says PERC, but the technology is TOPCon.',
    ]);
  });
});
