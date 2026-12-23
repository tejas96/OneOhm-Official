import { describe, expect, it } from 'vitest';
import { DEVELOPMENT_KEY } from './customer-map.js';
import { factColumns } from './project-facts.js';
import { keyOpens } from './target-key.js';

describe('factColumns', () => {
  it('locks an Aadhaar number and keeps only its last four digits readable', () => {
    const [shown, locked] = factColumns(
      'consumer_aadhaar_number',
      '1234 1234 1234',
      DEVELOPMENT_KEY,
    );
    expect(shown).toBe('XXXX XXXX 1234');
    expect(keyOpens(locked ?? '', DEVELOPMENT_KEY)).toBe(true);
  });

  it('leaves other facts as they are', () => {
    expect(factColumns('module_count', '6', DEVELOPMENT_KEY)).toEqual(['6', null]);
  });
});
