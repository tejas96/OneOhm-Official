import { describe, expect, it } from 'vitest';
import { factProblem } from './fact-fields';
import { shownFact, withoutMasked } from './secret-facts';

const KEY = 'consumer_aadhaar_number';

describe('secret facts', () => {
  it('shows only the last four digits, whatever way it was saved', () => {
    expect(shownFact(KEY, '2341 2341 2346')).toBe('XXXX XXXX 2346');
    expect(shownFact(KEY, '234123412346')).toBe('XXXX XXXX 2346');
    expect(shownFact(KEY, 'XXXX XXXX 2346')).toBe('XXXX XXXX 2346');
    expect(shownFact('consumer_number', '170012345678')).toBe('170012345678');
  });

  it('drops a masked value sent back unchanged, so it never replaces the real one', () => {
    expect(withoutMasked({ [KEY]: 'XXXX XXXX 2346', site_floors: '2' })).toEqual({
      site_floors: '2',
    });
    expect(withoutMasked({ [KEY]: '2341 2341 2346' })).toEqual({ [KEY]: '2341 2341 2346' });
  });

  it('takes only a real Aadhaar number, like the customer page', () => {
    expect(factProblem(KEY, '2341 2341 2346')).toBeNull();
    for (const typed of ['0000 0000 0000', '234123412345', '23412341234'])
      expect(factProblem(KEY, typed), typed).toMatch(/12-digit/);
  });
});
