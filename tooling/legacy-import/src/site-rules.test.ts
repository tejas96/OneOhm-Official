import { describe, expect, it } from 'vitest';
import { addressLine, consumerNumber, freeLabel } from './customer-map.js';
import { leadNotes } from './customer-notes.js';

// The new app refuses to save a site that breaks these rules, so an imported one must keep them.

describe('the name of an imported site', () => {
  it('is its own under one customer: a second one of the same name gets a number', () => {
    const taken = new Set<string>();
    expect(freeLabel('Sangli', taken)).toBe('Sangli');
    expect(freeLabel(' sangli ', taken)).toBe('sangli 2');
    expect(freeLabel('Sangli', taken)).toBe('Sangli 3');
    expect(freeLabel('Farm', taken)).toBe('Farm');
  });

  it('skips a number the old app already used in a name', () => {
    const taken = new Set<string>(['home', 'home 2']);
    expect(freeLabel('Home', taken)).toBe('Home 3');
  });
});

describe('the consumer number of an imported site', () => {
  it('is kept the way the new app saves it', () => {
    expect(consumerNumber(' 2512 3400-1234 ')).toEqual({ number: '251234001234', wrong: null });
    expect(consumerNumber(null)).toEqual({ number: null, wrong: null });
    expect(consumerNumber('  ')).toEqual({ number: null, wrong: null });
  });

  it('goes to the notes when the new app would refuse it', () => {
    expect(consumerNumber('NOT KNOWN')).toEqual({ number: null, wrong: 'NOT KNOWN' });
    expect(consumerNumber('12')).toEqual({ number: null, wrong: '12' });
    const site = { consumer_number: 'NOT KNOWN' };
    expect(leadNotes({}, site)).toBe('Consumer number (old, check the bill): NOT KNOWN');
    expect(leadNotes({}, { consumer_number: '251234001234' })).toBeNull();
  });

  it('goes to the notes when another site has it already: the new app keeps each number once', () => {
    expect(leadNotes({}, { consumer_number: '251234001234', number_taken: true })).toBe(
      'Consumer number (old, already on another site): 251234001234',
    );
  });
});

describe('the address of an imported site', () => {
  it('is long enough for the new app, with the city when the old one is too short', () => {
    expect(addressLine('12 Main Road, Vita', 'Vita')).toBe('12 Main Road, Vita');
    expect(addressLine('A', 'Vita')).toBe('A, Vita');
    expect(addressLine(null, 'Vita')).toBe('Vita');
    expect(addressLine(null, 'Oz')).toBe('Oz, address not recorded');
    expect(addressLine('A', 'B')).toBe('A, B');
  });
});
