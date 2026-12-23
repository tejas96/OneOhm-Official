import { describe, expect, it } from 'vitest';
import { card } from '../pricing/costing.fixtures';
import { factProblems } from './fact-fields';
import { structureChoices, structureFromChoice, structureFromRoof } from './structure-choices';

const custom = card.sites.custom;
const own = {
  sites: {
    ...card.sites,
    rcc_elevated: { ...card.sites.rcc_elevated, archived: true },
    elevated_6x9: { ...custom, name: 'Elevated 6x9 Feet With Walkway' },
  },
};

describe('structure choices of a survey', () => {
  it('offers the kinds in use and the quoted one', () => {
    expect(structureChoices(own, null)).toContain('Elevated 6x9 Feet With Walkway');
    expect(structureChoices(own, null)).not.toContain('Elevated on RCC roof');
    expect(structureChoices(own, 'rcc_elevated')).toContain('Elevated on RCC roof');
  });

  it('reads every choice back as its own kind', () => {
    for (const [key, site] of Object.entries(own.sites)) {
      const text = structureChoices({ sites: { ...own.sites } }, key).find(
        (choice) => structureFromChoice(own, choice, key) === key,
      );
      expect(text, site.label).toBeDefined();
    }
    expect(structureFromChoice(own, 'Elevated on RCC roof', 'elevated_6x9')).toBeNull();
  });

  it('accepts only the choices given', () => {
    const choices = { structure_type: structureChoices(own, null) };
    const problem = (value: string) => factProblems({ structure_type: value }, choices);
    expect(problem('elevated 6x9 feet with walkway')).toEqual({});
    expect(problem('Elevated on RCC roof')).toHaveProperty('structure_type');
  });

  it('keeps the quoted structure on a concrete roof', () => {
    expect(structureFromRoof(own, 'rcc', 'elevated_6x9')).toBe('Elevated 6x9 Feet With Walkway');
    expect(structureFromRoof(own, 'tin', 'elevated_6x9')).toBe('Tin shed');
    expect(structureFromRoof(own, 'rcc', 'tin_shed')).toBeNull();
  });
});
