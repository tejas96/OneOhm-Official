import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import { isSaveError, noteSaveErrors, valuesIn, valueText } from './save-errors';

describe('noteSaveErrors', () => {
  it('knows a save message from a message about what is typed', () => {
    noteSaveErrors({ vendorId: 'Pick one from the list.', notes: undefined });
    expect(isSaveError('Pick one from the list.')).toBe(true);
    expect(isSaveError('IFSC has 11 letters.')).toBe(false);
  });
});

describe('valuesIn', () => {
  it('reads the value or the tick of each control', () => {
    expect(valuesIn(createElement('input', { value: 'A', readOnly: true }))).toBe('A');
    expect(valuesIn(createElement('input', { checked: true, readOnly: true }))).toBe('true');
    expect(valuesIn('text')).toBe('');
  });

  it('compares lists by what is in them, not by which list it is', () => {
    expect(valueText(['a', 'b'])).toBe(valueText(['a', 'b']));
    expect(valueText(['a'])).not.toBe(valueText(['a', 'b']));
    expect(valueText(undefined)).toBe('');
    expect(valueText(null)).toBe('null');
  });
});
