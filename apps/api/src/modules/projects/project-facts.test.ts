import { describe, expect, it } from 'vitest';
import { FieldCipher } from '../people/identity/field-cipher';
import { factColumns, openFact } from './project-facts';

const cipher = new FieldCipher(Buffer.alloc(32, 7).toString('base64'));

describe('project facts', () => {
  it('seals the Aadhaar number and keeps only its masked form in clear', () => {
    const saved = factColumns('consumer_aadhaar_number', '2341 2341 2346', cipher);
    expect(saved.value).toBe('XXXX XXXX 2346');
    expect(saved.valueEnc).not.toContain('2341');
    expect(openFact(saved, cipher)).toBe('2341 2341 2346');
  });

  it('keeps every other fact as it was typed', () => {
    const saved = factColumns('consumer_number', '170012345678', cipher);
    expect(saved).toEqual({ value: '170012345678', valueEnc: null });
    expect(openFact(saved, cipher)).toBe('170012345678');
  });
});
