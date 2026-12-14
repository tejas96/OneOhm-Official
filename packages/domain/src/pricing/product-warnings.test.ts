import { describe, expect, it } from 'vitest';
import { productWarnings, type WarnedProduct } from './product-warnings';

const panel: WarnedProduct = {
  sku: 'P1',
  name: 'Waaree TOPCon DCR 600-620Wp',
  brand: 'Waaree',
  category: 'panel',
  wattageWp: 610,
  minWattageWp: 610,
  maxWattageWp: 620,
  technology: 'TOPCon',
  efficiencyBp: 2_230,
  dcr: true,
  pricePaise: 15_250_00,
  costPaise: 0,
  taxRateBp: 500,
};
const inverter: WarnedProduct = {
  sku: 'I1',
  name: 'Goodwe 5KW 1-Phase On-Grid Inverter',
  brand: 'Goodwe',
  category: 'inverter',
  ratedW: 5_000,
  phase: 'single',
  technology: 'On-grid',
  pricePaise: 31_800_00,
  costPaise: 0,
  taxRateBp: 500,
};
const battery: WarnedProduct = {
  sku: 'B1',
  name: 'LFP pack 10 kWh',
  brand: 'Any',
  category: 'battery',
  ratedW: 5_000,
  capacityWh: 10_000,
  pricePaise: 2_00_000_00,
  costPaise: 0,
  taxRateBp: 1_800,
};
const codes = (product: WarnedProduct, others: readonly WarnedProduct[] = []) =>
  productWarnings(product, others).map((warning) => warning.code);

describe('product warnings', () => {
  it('says nothing about real products', () => {
    expect(codes(panel)).toEqual([]);
    expect(codes(inverter)).toEqual([]);
    expect(codes(battery)).toEqual([]);
    expect(
      codes({
        ...inverter,
        name: 'DEYE 10KW 3-Phase Hybrid- Storage -16kwh',
        ratedW: 10_000,
        phase: 'three',
        technology: 'Hybrid',
        pricePaise: 4_08_000_00,
      }),
    ).toEqual([]);
    expect(
      codes({
        ...panel,
        name: 'Waaree Solar Panel TOPCon Non-DCR -585Wp',
        dcr: false,
        wattageWp: 575,
        minWattageWp: 575,
        maxWattageWp: 590,
        pricePaise: 9_200_00,
      }),
    ).toEqual([]);
  });

  it('warns about a price per watt typed for a panel, and one digit too many', () => {
    expect(codes({ ...panel, pricePaise: 24_00 })).toEqual(['panel_price']);
    expect(codes({ ...panel, pricePaise: 1_52_500_00 })).toEqual(['panel_price']);
  });

  it('warns about an inverter of 5000 kW', () => {
    expect(codes({ ...inverter, ratedW: 5_000_000 })).toEqual(
      expect.arrayContaining(['inverter_size', 'name_size']),
    );
  });

  it('warns about a big single-phase inverter', () => {
    expect(codes({ ...inverter, name: 'X', ratedW: 100_000, pricePaise: 2_60_000_00 })).toEqual([
      'single_phase_size',
    ]);
  });

  it('warns about a battery typed in watts', () => {
    expect(codes({ ...battery, ratedW: 5_000_000 })).toEqual(['battery_power']);
    expect(codes({ ...battery, name: 'LFP pack', capacityWh: 10_000_000 })).toEqual([
      'battery_size',
    ]);
  });

  it('rounds what the sentence shows', () => {
    expect(productWarnings({ ...panel, pricePaise: 24_00 }, [])).toEqual([
      { code: 'panel_price', values: { perWatt: '0.04' } },
    ]);
    expect(productWarnings({ ...inverter, ratedW: 3_000 }, [])).toContainEqual({
      code: 'name_size',
      values: { named: '5 kW', size: '3 kW' },
    });
    expect(productWarnings({ ...panel, efficiencyBp: 215 }, [])).toEqual([
      { code: 'efficiency', values: { percent: '2.15' } },
    ]);
  });

  it('warns when the size in the name is another size', () => {
    expect(codes({ ...inverter, ratedW: 3_000 })).toContain('name_size');
    expect(
      codes({
        ...inverter,
        name: 'Deye 5KW Hybrid Inverter',
        technology: 'Hybrid',
        ratedW: 50_000,
        phase: 'three',
        pricePaise: 8_00_000_00,
      }),
    ).toEqual(['name_size']);
    expect(codes({ ...battery, capacityWh: 5_000 })).toEqual(['name_size']);
    expect(codes({ ...battery, name: 'LFP pack 5 kWh', capacityWh: 5_120 })).toEqual([]);
    expect(productWarnings({ ...panel, name: 'Waaree TOPCon DCR 550Wp' }, [])).toEqual([
      { code: 'name_size', values: { named: '550 Wp', size: '610–620 Wp' } },
    ]);
  });

  it('warns when the name disagrees with DCR, phase, type or technology', () => {
    expect(codes({ ...panel, name: 'Waaree Non-DCR 620Wp' })).toEqual(['name_dcr']);
    expect(codes({ ...inverter, phase: 'three' })).toEqual(['name_phase']);
    expect(codes({ ...inverter, technology: 'Hybrid', pricePaise: 80_000_00 })).toEqual([
      'name_type',
    ]);
    expect(productWarnings({ ...panel, name: 'Tata PERC 610Wp' }, [])).toEqual([
      { code: 'name_technology', values: { named: 'PERC', technology: 'TOPCon' } },
    ]);
  });

  it('warns about efficiency, cost and GST', () => {
    expect(codes({ ...inverter, efficiencyBp: 5_000 })).toEqual(['efficiency']);
    expect(codes({ ...panel, costPaise: 16_000_00 })).toEqual(['cost_above_price']);
    expect(codes({ ...panel, taxRateBp: 0 })).toEqual(['gst_zero']);
  });

  it('warns about the same product under another SKU, never about itself', () => {
    const twin = { ...panel, id: 'b', sku: 'P2', name: 'waaree  topcon dcr 600-620wp' };
    expect(productWarnings({ ...panel, id: 'a' }, [twin])).toEqual([
      { code: 'duplicate', values: { sku: 'P2' } },
    ]);
    expect(productWarnings({ ...panel, id: 'a' }, [{ ...panel, id: 'a' }])).toEqual([]);
    expect(
      codes({ ...panel, modelNumber: 'WS-610' }, [
        { ...twin, name: 'Other', modelNumber: 'ws 610' },
      ]),
    ).toEqual(['duplicate']);
    // The same name in another size or DCR is another product ("Mono PERC module" 545 and 550).
    expect(codes({ ...panel, id: 'a' }, [{ ...twin, wattageWp: 580 }])).toEqual([]);
    expect(codes({ ...panel, id: 'a' }, [{ ...twin, dcr: false }])).toEqual([]);
  });

  it('warns about a copy of other goods too, whatever their DCR holds', () => {
    // Only a panel has a DCR choice: a new draft holds null, a saved product false.
    expect(codes({ ...inverter, dcr: null }, [{ ...inverter, sku: 'I2', dcr: false }])).toEqual([
      'duplicate',
    ]);
  });

  it('stays quiet while the form is half filled', () => {
    expect(
      codes({
        ...panel,
        name: '',
        brand: '',
        sku: '',
        wattageWp: null,
        minWattageWp: null,
        maxWattageWp: null,
        pricePaise: null,
        dcr: null,
      }),
    ).toEqual([]);
  });

  it('asks nothing about other goods but cost, GST and copies', () => {
    const cable: WarnedProduct = {
      sku: 'C1',
      name: 'DC cable 4 sq mm 5 kW',
      brand: 'Polycab',
      category: 'cable',
      pricePaise: 60_00,
      costPaise: 45_00,
      taxRateBp: 1_800,
    };
    expect(codes(cable)).toEqual([]);
    expect(codes({ ...cable, costPaise: 65_00 })).toEqual(['cost_above_price']);
  });
});
