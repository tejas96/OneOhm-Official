import type { Product } from '@oneohm/api-contracts';
import { systemWarnings } from '@oneohm/domain';
import { describe, expect, it } from 'vitest';
import { countedPanels, EMPTY_QUOTE, pickedSystem, sizeText, usedPanel } from './quote-form';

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
});
