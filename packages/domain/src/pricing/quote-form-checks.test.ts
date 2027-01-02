import { describe, expect, it } from 'vitest';
import { panelOfKind } from './default-products';
import { builderProblems } from './quote-form-checks';

const form = {
  targetKw: '3',
  floors: '1',
  distanceKm: '0',
  discountRupees: '',
  households: '',
  subsidyCategory: 'individual',
  inverters: [],
  structureType: 'rcc_elevated',
  dcCableMeters: '',
  acCableMeters: '',
};

describe('builderProblems', () => {
  it('asks for floors, except on a ground mount', () => {
    expect(builderProblems({ ...form, floors: '' })).toEqual({ floors: 'floors' });
    expect(builderProblems({ ...form, floors: '', structureType: 'ground_mount' })).toEqual({});
  });

  it('says a measured cable length cannot be right, never drops it', () => {
    expect(builderProblems({ ...form, dcCableMeters: '1.2.3', acCableMeters: '12.5' })).toEqual({
      dcCableMeters: 'cable',
    });
  });
});

describe('panelOfKind', () => {
  it('takes the nearest wattage of the other kind', () => {
    const panels = [
      { id: 'a', dcr: true, wattageWp: 540 },
      { id: 'b', dcr: false, wattageWp: 700 },
      { id: 'c', dcr: false, wattageWp: 550 },
    ];
    expect(panelOfKind(panels, false, panels[0])?.id).toBe('c');
    expect(panelOfKind(panels.slice(0, 1), false, panels[0])).toBeUndefined();
  });
});
