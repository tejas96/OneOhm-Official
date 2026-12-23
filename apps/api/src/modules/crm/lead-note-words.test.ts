import { describe, expect, it } from 'vitest';
import { leadNoteWords } from './lead-note-words';

describe('lead history in plain words', () => {
  it('says the stage names of a booked and a cancelled survey', () => {
    expect(leadNoteWords('Moved to Survey scheduled (visit booked). Was: contacted.')).toBe(
      'Moved from Contacted to Survey booked (visit booked).',
    );
    expect(leadNoteWords('Moved to Survey scheduled (visit booked).')).toBe(
      'Moved to Survey booked (visit booked).',
    );
    expect(leadNoteWords('Back to contacted: the survey visit was cancelled.')).toBe(
      'Back to Contacted: the survey visit was cancelled.',
    );
  });

  it('says a stored day as a date', () => {
    expect(leadNoteWords('Next action on 2026-12-26 at 10:00: Site survey.')).toBe(
      'Next action on 26 Dec 2026 at 10:00: Site survey.',
    );
    expect(leadNoteWords('Reason: Other. Try again on 2027-01-05.')).toBe(
      'Reason: Other. Try again on 5 Jan 2027.',
    );
  });

  it('leaves other text alone', () => {
    for (const text of [
      'Website form on /offer-2026-12-26: call me',
      'Meter 2026-99-99 is broken',
      'Back to back: two calls',
      'Bill 1234-56-789',
    ])
      expect(leadNoteWords(text)).toBe(text);
  });
});
