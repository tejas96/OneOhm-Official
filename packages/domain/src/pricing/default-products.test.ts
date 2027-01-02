import { describe, expect, it } from 'vitest';
import { panelOfKind, suggestPanel } from './default-products';

const panels = [
  { id: 'a', active: true, dcr: false, pricePaise: 100 },
  { id: 'b', active: true, dcr: true, pricePaise: 300 },
  { id: 'c', active: true, dcr: true, pricePaise: 200 },
  { id: 'd', active: false, dcr: true, pricePaise: 50 },
];

describe('suggestPanel', () => {
  it('takes the cheapest active DCR panel for individual and society', () => {
    expect(suggestPanel(panels, 'individual')?.id).toBe('c');
    expect(suggestPanel(panels, 'society')?.id).toBe('c');
  });
  it('takes the cheapest active non-DCR panel for commercial', () => {
    expect(suggestPanel(panels, 'commercial')?.id).toBe('a');
  });
  it('falls back to the cheapest active panel when none is of the wanted kind', () => {
    expect(suggestPanel(panels.slice(0, 1), 'individual')?.id).toBe('a');
  });
  it('returns null when nothing is active', () => {
    expect(suggestPanel(panels.slice(3), 'individual')).toBeNull();
    expect(suggestPanel([], 'commercial')).toBeNull();
  });
});

describe('panelOfKind', () => {
  const panel = (
    id: string,
    brand: string,
    dcr: boolean,
    wattageWp: number,
    pricePaise: number,
  ) => ({
    id,
    brand,
    dcr,
    wattageWp,
    pricePaise,
  });
  const from = panel('from', 'Waaree', true, 530, 1500);
  const list = [
    from,
    panel('p1', 'Adani', false, 530, 900),
    panel('p2', 'Premier', false, 530, 800),
    panel('p3', 'Waaree', false, 530, 850),
    panel('p4', 'Waaree', false, 600, 700),
  ];

  it('takes the nearest wattage, then the same brand, then the cheapest', () => {
    expect(panelOfKind(list, false, from)?.id).toBe('p3');
    expect(panelOfKind(list, false, { ...from, brand: 'Navitas' })?.id).toBe('p2');
    expect(panelOfKind(list, false, { ...from, wattageWp: 590 })?.id).toBe('p4');
    expect(panelOfKind(list.slice(1), true, from)).toBeUndefined();
  });

  it('gives the same panel whatever the order of the list', () => {
    const twins = [panel('b', 'X', false, 530, 800), panel('a', 'Y', false, 530, 800)];
    expect(panelOfKind(twins, false, from)?.id).toBe('a');
    expect(panelOfKind([...twins].reverse(), false, from)?.id).toBe('a');
  });
});
