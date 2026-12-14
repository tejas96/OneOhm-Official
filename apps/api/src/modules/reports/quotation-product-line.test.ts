import { describe, expect, it } from 'vitest';
import { productLine } from './quotation-document';

describe('a product on the quotation', () => {
  it('prints the storage of a battery, and the size of an inverter as before', () => {
    const plain = { wattageWp: null, ratedW: 5_000, dcr: false };
    expect(productLine({ ...plain, name: 'LFP pack', capacityWh: 10_000 })).toBe(
      'LFP pack · 10 kWh',
    );
    expect(productLine({ ...plain, name: 'LFP pack 10 kWh', capacityWh: 10_000 })).toBe(
      'LFP pack 10 kWh',
    );
    expect(productLine({ ...plain, name: 'String inverter' })).toBe('String inverter · 5 kW');
  });
});
