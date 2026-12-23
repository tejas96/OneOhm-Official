import { describe, expect, it } from 'vitest';
import { asQuoted, quotedProduct, quotedProducts } from './quoted-products';

const panel = {
  id: 'panel-1',
  name: 'TOPCon 500',
  brand: 'Adani',
  wattageWp: 500,
  minWattageWp: 495,
  maxWattageWp: 505,
  ratedW: null,
  dcr: true,
  efficiencyBp: 2_250,
  technology: 'TOPCon',
  warrantyYears: 12,
  performanceWarrantyYears: 30,
  modelNumber: 'A-500',
  mpptCount: null,
  voltage: null,
  capacityWh: null,
};

describe('The products a quotation names', () => {
  it('stay as they were when it was saved, whatever the catalog says later', () => {
    const snapshot = { products: [quotedProduct(panel)] };
    const later = { ...panel, name: 'TOPCon 640', wattageWp: 640, warrantyYears: 5 };
    expect(quotedProducts(snapshot, [later]).get('panel-1')).toMatchObject({
      name: 'Adani TOPCon 500',
      wattageWp: 500,
      warrantyYears: 12,
    });
  });

  it('come from the catalog for a quotation saved before products were kept', () => {
    for (const snapshot of [null, {}, { products: 'x' }])
      expect(quotedProducts(snapshot, [panel]).get('panel-1')?.name).toBe('Adani TOPCon 500');
  });

  it('carry no price or cost, and hide the starter brand', () => {
    const row = { ...panel, brand: 'Starter catalog', costPaise: 1, pricePaise: 2 };
    expect(Object.keys(quotedProduct(row)).filter((key) => /paise/i.test(key))).toEqual([]);
    expect(quotedProducts({}, [row]).get('panel-1')?.name).toBe('TOPCon 500');
  });

  it('keep their specifications when a survey prices them again, at the money of the row', () => {
    const snapshot = { products: [quotedProduct(panel)] };
    const today = { ...panel, wattageWp: 640, costPaise: 9 };
    expect(asQuoted(today, snapshot)).toEqual({ ...panel, costPaise: 9 });
    // Another product swapped in by a scope change is the one in the catalog.
    expect(asQuoted({ ...today, id: 'panel-2' }, snapshot).wattageWp).toBe(640);
  });
});
