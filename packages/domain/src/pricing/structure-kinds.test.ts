import { describe, expect, it } from 'vitest';
import { cardProblems, rateUses } from './card-checks';
import { card, inverter, panel, rail, site } from './costing.fixtures';
import { type CostingCard, isStructureKey } from './costing-card';
import {
  offeredStructureKinds,
  removedStructureKinds,
  siteSetupOf,
  startStructure,
  structureKeyFrom,
  structureKindProblem,
  structureKinds,
  withStructureKind,
} from './structure-kinds';
import { designSystem } from './system-bom';

const messages = (value: CostingCard) =>
  cardProblems(value).map((problem) => [problem.path.join('.'), problem.message]);

describe('structure kind keys', () => {
  it('takes lower case letters, digits and underscores, up to 40', () => {
    expect(isStructureKey('elevated_6x9_walkway')).toBe(true);
    expect(isStructureKey('3x6_elevated')).toBe(true);
    expect(isStructureKey('Elevated')).toBe(false);
    expect(isStructureKey('with space')).toBe(false);
    expect(isStructureKey('_lead')).toBe(false);
    expect(isStructureKey('')).toBe(false);
    expect(isStructureKey('a'.repeat(40))).toBe(true);
    expect(isStructureKey('a'.repeat(41))).toBe(false);
  });

  it('makes a unique key from a name', () => {
    expect(structureKeyFrom('Elevated 6x9 with walkway', [])).toBe('elevated_6x9_with_walkway');
    expect(structureKeyFrom('Ground mount', ['ground_mount'])).toBe('ground_mount_2');
    expect(structureKeyFrom('Ground mount', ['ground_mount', 'ground_mount_2'])).toBe(
      'ground_mount_3',
    );
    expect(structureKeyFrom('  ₹ ', [])).toBe('structure');
    expect(isStructureKey(structureKeyFrom('x'.repeat(80), []))).toBe(true);
  });
});

describe('adding and archiving kinds', () => {
  const added = withStructureKind(card, 'Elevated 6x9 with walkway');

  it('copies the chosen kind so the new one prices straight away', () => {
    expect(added.key).toBe('elevated_6x9_with_walkway');
    const setup = added.card.sites[added.key];
    expect(setup).toMatchObject({ name: 'Elevated 6x9 with walkway', parts: rail.parts });
    expect(cardProblems(added.card)).toEqual([]);
    expect(structureKinds(added.card).map((kind) => kind.key)).toEqual([
      'rcc_elevated',
      'tin_shed',
      'aluminium_rail',
      'ground_mount',
      'custom',
      'elevated_6x9_with_walkway',
    ]);
    const design = designSystem({
      targetWp: 5_000,
      panel,
      inverters: [{ product: inverter, quantity: 1 }],
      site: { ...site, structureType: added.key },
      rates: added.card,
    });
    expect(design.lines.length).toBeGreaterThan(0);
  });

  it('counts the new kind where its rates are used', () => {
    expect(rateUses(added.card, 'rail').map((use) => use.site)).toContain(added.key);
  });

  it('leaves archived kinds out of the offer but keeps them for their quotations', () => {
    const archived = {
      ...added.card,
      sites: { ...added.card.sites, tin_shed: { ...rail, archived: true } },
    };
    expect(offeredStructureKinds(archived).map((kind) => kind.key)).not.toContain('tin_shed');
    expect(structureKindProblem(archived, 'tin_shed')).toBe('archived');
    expect(structureKindProblem(archived, 'tin_shed', 'tin_shed')).toBeNull();
    expect(structureKindProblem(archived, 'no_such_kind')).toBe('unknown');
    expect(structureKindProblem(archived, added.key)).toBeNull();
  });

  it('prices a kind the card no longer has as custom', () => {
    expect(siteSetupOf(card, 'gone')).toBe(card.sites.custom);
  });

  it('notices kinds dropped from the card', () => {
    expect(removedStructureKinds(added.card, card)).toEqual([added.key]);
    expect(removedStructureKinds(card, added.card)).toEqual([]);
  });
});

describe('structure kind checks', () => {
  it('keeps every built-in kind', () => {
    const { custom: _gone, ...sites } = card.sites;
    expect(messages({ ...card, sites } as CostingCard)).toContainEqual([
      'sites.custom',
      'Archive this structure kind instead.',
    ]);
  });

  it('wants a sound key and a name for added kinds', () => {
    const sites = { ...card.sites, 'Bad Key': { ...rail, name: 'Bad' }, unnamed: rail };
    expect(messages({ ...card, sites })).toEqual([
      ['sites.Bad Key', 'Use lower case letters, digits and underscores.'],
      ['sites.unnamed.name', 'Name the structure kind.'],
    ]);
  });

  it('wants different names', () => {
    const sites = {
      ...card.sites,
      tin_shed: { ...rail, name: 'Metal sheet' },
      metal_sheet: { ...rail, name: 'metal sheet ' },
    };
    expect(messages({ ...card, sites })).toEqual([
      ['sites.metal_sheet.name', 'Another structure kind uses this name.'],
    ]);
  });

  it('keeps one kind in use', () => {
    const sites = Object.fromEntries(
      Object.entries(card.sites).map(([key, setup]) => [key, { ...setup, archived: true }]),
    ) as CostingCard['sites'];
    expect(messages({ ...card, sites })).toEqual([
      ['sites', 'Keep at least one structure kind in use.'],
    ]);
  });

  it('still checks the rates an added kind names', () => {
    const sites = {
      ...card.sites,
      extra: { ...rail, name: 'Extra', crew: [{ rate: 'nope', workers: 1 }] },
    };
    expect(messages({ ...card, sites })).toEqual([
      ['sites.extra.crew.0.rate', 'Pick a rate that exists.'],
    ]);
  });
});

describe('the structure a new quote starts with', () => {
  const kind = (key: string, archived = false) => ({ key, archived });

  it('keeps the current one while it is on offer', () => {
    expect(startStructure([kind('aluminium_rail'), kind('rcc_elevated')], 'rcc_elevated')).toBe(
      'rcc_elevated',
    );
  });

  it('takes the usual 6x9, not the first in the list, when the current one is archived', () => {
    const kinds = [kind('rcc_elevated', true), kind('aluminium_rail'), kind('elevated_6x9')];
    expect(startStructure(kinds, 'rcc_elevated')).toBe('elevated_6x9');
  });

  it('takes the first on offer when 6x9 is not on offer', () => {
    const kinds = [kind('rcc_elevated', true), kind('ground_mount'), kind('elevated_6x9', true)];
    expect(startStructure(kinds, 'rcc_elevated')).toBe('ground_mount');
  });

  it('keeps the current one when nothing is known or on offer', () => {
    expect(startStructure([], 'rcc_elevated')).toBe('rcc_elevated');
    expect(startStructure([kind('ground_mount', true)], 'rcc_elevated')).toBe('rcc_elevated');
  });
});
