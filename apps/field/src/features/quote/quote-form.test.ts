import type { Product } from '@oneohm/api-contracts';
import { systemWarnings } from '@oneohm/domain';
import { describe, expect, it } from 'vitest';
import {
  countedPanels,
  EMPTY_QUOTE,
  pickedSystem,
  sizeText,
  usedPanel,
  withSite,
} from './quote-form';

const panel = (wattageWp: number) => ({ id: `p${wattageWp}`, wattageWp }) as Product;

describe('quick quote form', () => {
  it('reads the typed size as the shared rules do', () => {
    expect(sizeText('3,3')).toBe('3.3');
    expect(sizeText('3.3')).toBe('3.3');
    expect(sizeText('0.1')).toBe('');
    expect(sizeText('')).toBe('');
  });

  it('makes the size follow a count set by hand', () => {
    expect(countedPanels(7, panel(550))).toEqual({ panelCount: 7, sizeKw: '3.85' });
  });

  it('keeps that count when the panel changes, and a typed size otherwise', () => {
    expect(usedPanel({ panelCount: 7 }, panel(600))).toEqual({ panelCount: 7, sizeKw: '4.2' });
    expect(usedPanel({ panelCount: null }, panel(600))).toEqual({ panelCount: null });
    expect(usedPanel({ panelCount: 7 }, undefined)).toEqual({});
  });

  it('gives the shared warnings the system on the form', () => {
    const catalog = { panels: [panel(500)], inverters: [] };
    const form = { ...EMPTY_QUOTE, systemType: 'hybrid', sizeKw: '6' } as const;
    const site = { phase: null, sanctionedLoadW: 5000 };
    const kinds = systemWarnings(pickedSystem(form, 'p500', []), catalog, site);
    expect(kinds.map((warning) => warning.kind)).toEqual(['overLoad', 'noBattery']);
  });

  const site = {
    propertyId: 'a',
    leadId: null,
    title: 'A',
    subtitle: '',
    subsidyCategory: 'society',
    households: 12,
    floors: 4,
    phase: null,
    sanctionedLoadW: null,
    sizeWp: 5_500,
  } as const;

  it('takes category, floors, households and size from the site', () => {
    expect(withSite(EMPTY_QUOTE, site, false)).toMatchObject({
      category: 'society',
      floors: '4',
      households: '12',
      sizeKw: '5.5',
    });
    expect(withSite({ ...EMPTY_QUOTE, sizeKw: '3' }, site, false).sizeKw).toBe('3');
  });

  it('drops what was typed for another site, and keeps the system', () => {
    const typed = { ...EMPTY_QUOTE, sizeKw: '3', distanceKm: '80', dcCableMeters: '40' };
    const bare = { ...site, floors: null, households: null };
    expect(withSite({ ...typed, floors: '9' }, bare, true)).toMatchObject({
      sizeKw: '3',
      floors: '1',
      distanceKm: null,
      dcCableMeters: '',
    });
    expect(withSite(typed, bare, false).distanceKm).toBe('80');
  });
});
