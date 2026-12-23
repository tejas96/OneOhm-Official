import { describe, expect, it } from 'vitest';
import { factProblem, factProblems } from './fact-fields';
import { factSetProblems } from './fact-limits';

const TODAY = '2026-12-22';
const problem = (key: string, value: string) => factProblem(key, value, undefined, TODAY);

describe('values that cannot be true (QA A-84, A-45)', () => {
  it.each([
    ['sanction_date', '2030-01-01'],
    ['commissioning_date', '2026-12-23'],
    ['installation_date', '1800-01-01'],
    ['inverter_year_of_manufacturing', '1800'],
    ['inverter_year_of_manufacturing', '2027'],
    ['earthing_resistance', '99999'],
    ['earthing_resistance', '5'],
    ['earthing_resistance', '0'],
    ['cmc_period_years', '99'],
    ['dc_cable_meters', '0'],
    ['module_count', '0'],
    ['module_wattage', '5'],
  ])('refuses %s = %s', (key, value) => {
    expect(problem(key, value)).toBeTruthy();
  });

  it.each([
    ['sanction_date', '2026-12-22'],
    ['inverter_year_of_manufacturing', '2026'],
    ['earthing_resistance', '3.2'],
    ['cmc_period_years', '5'],
    ['dc_cable_meters', '40'],
    ['site_floors', '0'],
    ['module_count', '10'],
    ['module_wattage', '540'],
  ])('takes %s = %s', (key, value) => {
    expect(problem(key, value)).toBeNull();
  });

  it('says why the earthing must be under 5 ohm', () => {
    expect(problem('earthing_resistance', '8')).toMatch(/less than 5.*certifies/s);
  });

  it('checks a whole set of facts', () => {
    const facts = { earthing_resistance: '9', site_floors: '2' };
    expect(Object.keys(factProblems(facts, {}, TODAY))).toEqual(['earthing_resistance']);
  });
});

describe('facts that disagree', () => {
  it('wants a serial for every panel (QA A-83)', () => {
    const serials = Array.from({ length: 9 }, (_, index) => `P${index}`).join(', ');
    expect(factSetProblems({ module_serial_numbers: serials, module_count: '10' })).toEqual({
      module_serial_numbers: 'You typed 9 serial numbers for 10 panels. Every panel needs one.',
    });
    expect(
      factSetProblems({ module_serial_numbers: `${serials}\nP9`, module_count: '10' }),
    ).toEqual({});
  });

  it('refuses one serial typed two times, also in small letters', () => {
    expect(factSetProblems({ module_count: '3', module_serial_numbers: 'A1, A2, a2' })).toEqual({
      module_serial_numbers: 'a2 is in the list two times. Every panel has its own serial number.',
    });
  });

  it('compares with what the project already knows', () => {
    expect(factSetProblems({ module_serial_numbers: 'A1' }, { module_count: '2' })).toHaveProperty(
      'module_serial_numbers',
    );
    expect(factSetProblems({ site_floors: '1' }, { module_count: '2' })).toEqual({});
  });

  it('keeps the shadow-free area inside the roof (QA A-45)', () => {
    const roof = { roof_length_m: '10', roof_width_m: '8' };
    expect(factSetProblems({ ...roof, shadow_free_area_sqm: '200' })).toHaveProperty(
      'shadow_free_area_sqm',
    );
    expect(factSetProblems({ ...roof, shadow_free_area_sqm: '80' })).toEqual({});
  });
});
