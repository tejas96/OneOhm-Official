import { describe, expect, it } from 'vitest';
import { type AutoInverterModel, autoInverters, includesBattery } from './inverter-auto';

const model = (
  id: string,
  kw: number,
  price: number,
  over: Partial<AutoInverterModel> = {},
): AutoInverterModel => ({
  id,
  ratedW: kw * 1000,
  pricePaise: price * 100,
  phase: 'single',
  includesBattery: false,
  ...over,
});
const three = { phase: 'three' } as const;
const catalog = [
  model('a3', 3, 13_500),
  model('b3', 3, 13_000),
  model('a5', 5, 22_000),
  model('t5', 5, 35_000, three),
  model('t10', 10, 52_000, three),
  model('t20', 20, 65_800, three),
];
const ids = (wp: number, phase: 'single' | 'three' | null, models = catalog) =>
  autoInverters(models, wp, phase).map((pick) => `${pick.productId}×${pick.quantity}`);

describe('autoInverters', () => {
  it('takes the cheapest model that carries the panels', () => {
    expect(ids(3300, 'single')).toEqual(['b3×1']);
    // A little over 110% is still normal; 5 kW would be far too large here.
    expect(ids(3301, 'single')).toEqual(['b3×1']);
    expect(ids(4500, 'single')).toEqual(['a5×1']);
  });

  it('combines inverters when that costs less, the larger one first', () => {
    expect(ids(6600, 'single')).toEqual(['b3×2']);
    expect(ids(8500, 'single')).toEqual(['a5×1', 'b3×1']);
  });

  it('takes one that fits over two that are far too large', () => {
    const hybrids = [model('h5', 5, 80_000)];
    expect(ids(5500, 'single', hybrids)).toEqual(['h5×1']);
    expect(ids(5995, 'single', hybrids)).toEqual(['h5×1']);
    expect(ids(6600, 'single', hybrids)).toEqual(['h5×2']);
    expect(ids(8200, 'single', hybrids)).toEqual(['h5×2']);
  });

  it('keeps to the phase of the site', () => {
    expect(ids(5000, 'three')).toEqual(['t5×1']);
    expect(ids(10_000, 'single')).toEqual(['a5×2']);
  });

  it('takes a large site with no recorded phase as three phase', () => {
    expect(ids(10_000, null)).toEqual(['t10×1']);
    expect(ids(5000, null)).toEqual(['a5×1']);
  });

  it('uses another phase only when the catalog has no other', () => {
    expect(ids(5000, 'three', [model('a5', 5, 22_000)])).toEqual(['a5×1']);
  });

  it('avoids a kit with a battery in its price when it can', () => {
    const kit = model('kit3', 3, 10_000, { includesBattery: true });
    expect(ids(3000, 'single', [kit, model('h5', 5, 80_000)])).toEqual(['h5×1']);
    expect(ids(3000, 'single', [kit])).toEqual(['kit3×1']);
  });

  it('avoids far too large an inverter, unless it is all there is', () => {
    const cheap = model('huge', 50, 9000);
    expect(ids(3000, 'single', [...catalog, cheap])).toEqual(['b3×1']);
    expect(ids(3000, 'single', [cheap])).toEqual(['huge×1']);
  });

  it('leaves out models with no price or size when others have them', () => {
    expect(ids(3000, 'single', [model('free', 3, 0), model('b3', 3, 13_000)])).toEqual(['b3×1']);
    expect(ids(3000, 'single', [model('unrated', 0, 10)])).toEqual([]);
  });

  it('still covers a system larger than five of the largest', () => {
    const picks = autoInverters(catalog, 300_000, 'three');
    const total = picks.reduce(
      (sum, pick) =>
        sum + (catalog.find((item) => item.id === pick.productId)?.ratedW ?? 0) * pick.quantity,
      0,
    );
    expect(total * 1.1).toBeGreaterThanOrEqual(300_000);
  });

  it('never lists more of a model than a quotation can hold', () => {
    expect(ids(1_000_000, 'single')).toEqual(['a5×50']);
  });

  it('picks nothing without a size or a catalog', () => {
    expect(ids(0, 'single')).toEqual([]);
    expect(ids(Number.NaN, 'single')).toEqual([]);
    expect(ids(3000, 'single', [])).toEqual([]);
  });
});

describe('includesBattery', () => {
  it('reads it from the catalog name', () => {
    for (const name of ['3KW Hybrid- 5kwh', '5KW Hybrid- Storage 16Kwh', 'Hybrid- Storage -16kwh'])
      expect(includesBattery(name)).toBe(true);
    for (const name of ['5KW Hybrid- without Storage', '20KW Hybrid- WS', 'Solis Hybrid Inverter'])
      expect(includesBattery(name)).toBe(false);
  });
});
