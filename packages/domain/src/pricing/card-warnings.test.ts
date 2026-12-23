import { describe, expect, it } from 'vitest';
import { type CardFacts, cardWarnings, newCardWarnings } from './card-warnings';
import { card, rail, rate, rupees } from './costing.fixtures';
import { type CostingCard, type RateLine, withCatalogPrices } from './costing-card';

const NONE: CardFacts = { productsWithoutCost: 0 };
const codes = (next: CostingCard, facts = NONE) =>
  cardWarnings(next, facts).map(({ code, label }) => `${code}: ${label}`);
const withLine = (key: string, change: Partial<RateLine>): CostingCard => ({
  ...card,
  rateLines: card.rateLines.map((line) => (line.key === key ? { ...line, ...change } : line)),
});
const withSite = (key: string, change: object): CostingCard => ({
  ...card,
  sites: { ...card.sites, [key]: { ...card.sites.custom, ...change } },
});
const margin = (next: CostingCard): CostingCard => ({
  ...next,
  pricing: { ...next.pricing, mode: 'margin' },
});

describe('rate card warnings', () => {
  it('says nothing about a sound card', () => {
    expect(codes(card)).toEqual([]);
    expect(codes(margin(card))).toEqual([]);
  });

  it('warns about a rate at ₹0 that quotations use', () => {
    expect(codes(withLine('earthing', { pricePaise: 0, costPaise: 0 }))).toEqual([
      'zero_price: earthing',
    ]);
    const unused = rate('spare', 'other', 'nos', 0, 0);
    expect(codes({ ...card, rateLines: [...card.rateLines, unused] })).toEqual([]);
  });

  it('does not count a site type that is archived as a use', () => {
    const only = rate('spare', 'structure', 'nos', 0, 0);
    const part = { rate: 'spare', per: 'panel', qty: 1 } as const;
    const site = (archived: boolean) => ({
      ...withSite('old', { archived, parts: [part] }),
      rateLines: [...card.rateLines, only],
    });
    expect(codes(site(false))).toEqual(['zero_price: spare']);
    expect(codes(site(true))).toEqual([]);
  });

  it('warns about a structure at ₹0 per kW, when it is offered and has no parts', () => {
    const free = { perKw: { pricePaise: 0, costPaise: 0 }, name: 'Shed' };
    expect(codes(withSite('shed', free))).toEqual(['zero_structure: Shed']);
    expect(codes(withSite('shed', { ...free, archived: true }))).toEqual([]);
    expect(codes(withSite('shed', { ...free, parts: card.sites.rcc_elevated.parts }))).toEqual([]);
    // No name: its own words, never its key.
    expect(codes(withSite('shed', { ...free, name: undefined }))).toEqual([
      'zero_structure: Aluminium rail',
    ]);
  });

  it('warns about selling below cost, only while prices are typed', () => {
    const cheap = withLine('rail', { costPaise: rupees(400) });
    expect(codes(cheap)).toEqual(['below_cost: rail']);
    expect(codes(margin(cheap))).toEqual([]);
    const structure = withSite('shed', {
      name: 'Shed',
      perKw: { pricePaise: rupees(3_000), costPaise: rupees(3_500) },
    });
    expect(codes(structure)).toEqual(['below_cost: Shed']);
  });

  it('warns when a crew and installation per kW both charge labour', () => {
    const perKw: CostingCard = {
      ...card,
      rateLines: [...card.rateLines, rate('installation', 'labour', 'kW', 4_000, 3_000)],
      jobItems: [...card.jobItems, { rate: 'installation', per: 'kw', qty: 1 }],
    };
    const bare = { ...rail, crew: [] };
    const noCrew = {
      rcc_elevated: bare,
      tin_shed: bare,
      aluminium_rail: bare,
      ground_mount: bare,
      custom: bare,
    };
    expect(codes({ ...perKw, sites: noCrew })).toEqual([]);
    expect(codes({ ...perKw, sites: { ...noCrew, tin_shed: { ...rail, name: 'Tin' } } })).toEqual([
      'double_labour: Tin',
    ]);
  });

  it('warns about missing costs when prices follow from cost', () => {
    const noCost = withLine('earthing', { pricePaise: 0, costPaise: 0 });
    expect(codes(margin(noCost))).toEqual(['margin_no_cost: earthing']);
    const structure = withSite('shed', {
      name: 'Shed',
      perKw: { pricePaise: rupees(3_000), costPaise: 0 },
    });
    expect(codes(margin(structure))).toEqual(['margin_no_cost: Shed']);
    expect(codes(margin({ ...card, travel: { ...card.travel, flatPaise: 0 } }))).toEqual([
      'margin_no_cost: Travel to site',
    ]);
    expect(codes(margin(card), { productsWithoutCost: 104 })).toEqual(['margin_products: 104']);
    expect(codes(card, { productsWithoutCost: 104 })).toEqual([]);
  });

  it('judges a linked rate by its product', () => {
    const linked = withLine('dc_4', { pricePaise: 0, costPaise: 0 });
    const product = { id: 'product-dc_4', pricePaise: 6_000, costPaise: 4_500, taxRateBp: 1_800 };
    expect(codes(withCatalogPrices(linked, [product]))).toEqual([]);
    expect(codes(margin(withCatalogPrices(linked, [{ ...product, costPaise: 0 }])))).toEqual([
      'margin_no_cost: dc 4',
    ]);
  });

  it('warns about two rates with one name, a wide discount limit and no GST', () => {
    const twin = rate('rail_2', 'structure', 'm', 380, 300);
    expect(
      codes({ ...card, rateLines: [...card.rateLines, { ...twin, label: ' Rail ' }] }),
    ).toEqual(['duplicate_name: Rail']);
    expect(codes({ ...card, discountApprovalBp: 2_000 })).toEqual([]);
    expect(codes({ ...card, discountApprovalBp: 2_001 })).toEqual(['discount_limit: 20.01%']);
    expect(codes({ ...card, goodsTaxBp: 0 })).toEqual(['zero_gst: goods']);
    expect(codes({ ...card, serviceTaxBp: 0 })).toEqual(['zero_gst: services']);
  });

  it('asks only about what is new, and again when a price gets worse', () => {
    const cheap = withLine('rail', { pricePaise: rupees(45), costPaise: rupees(50) });
    expect(newCardWarnings(cheap, cheap, NONE)).toEqual([]);
    expect(newCardWarnings({ ...cheap, goodsTaxBp: 0 }, cheap, NONE)).toHaveLength(1);
    const worse = withLine('rail', { pricePaise: 450, costPaise: rupees(50) });
    expect(newCardWarnings(worse, cheap, NONE)).toMatchObject([
      { code: 'below_cost', label: 'rail' },
    ]);
  });

  it('warns when the first part ends the price per kW of a structure, once', () => {
    const perKw = { pricePaise: rupees(900), costPaise: rupees(800) };
    const before = withSite('shed', { name: 'Shed', perKw, parts: [] });
    const after = withSite('shed', { name: 'Shed', perKw, parts: card.sites.rcc_elevated.parts });
    const asked = (next: CostingCard, saved: CostingCard) =>
      newCardWarnings(next, saved, NONE).map(({ code, label }) => `${code}: ${label}`);
    expect(asked(after, before)).toEqual(['parts_take_over: Shed']);
    expect(asked(after, after)).toEqual([]);
    expect(asked(before, after)).toEqual([]);
    // Nothing is lost when there was no price per kW.
    const none = { pricePaise: 0, costPaise: 0 };
    const free = (parts: CostingCard['sites'][string]['parts']) =>
      withSite('shed', { name: 'Shed', perKw: none, parts });
    expect(asked(free(card.sites.rcc_elevated.parts), free([]))).toEqual([]);
  });

  it('warns when nothing on a job charges for labour', () => {
    const bare = {
      ...card,
      jobItems: card.jobItems.filter((item) => item.rate !== 'installation'),
      sites: { ...card.sites, shed: { ...card.sites.custom, name: 'Shed', crew: [] } },
    };
    expect(codes(bare)).toContain('no_labour: Shed');
  });
});
