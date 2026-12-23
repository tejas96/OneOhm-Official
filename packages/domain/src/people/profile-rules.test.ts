import { describe, expect, it } from 'vitest';
import { livesNearSite } from './near-site';
import { profileProblems, wholeYears } from './profile-rules';

const today = '2026-12-07';

describe('wholeYears', () => {
  it('counts a birthday on the day itself', () => {
    expect(wholeYears('2000-12-07', today)).toBe(26);
    expect(wholeYears('2000-12-08', today)).toBe(25);
  });
});

describe('profileProblems', () => {
  it('accepts a sensible profile', () => {
    expect(
      profileProblems(
        {
          dateOfBirth: '1990-01-01',
          joinedOn: today,
          experienceYears: 0,
          pincode: '416416',
          alternatePhone: '+919800000001',
          mainPhone: '+919800000000',
        },
        today,
      ),
    ).toEqual({});
  });

  it('keeps age between 16 and 80', () => {
    expect(profileProblems({ dateOfBirth: '2010-12-08' }, today)).toEqual({
      dateOfBirth: 'age_range',
    });
    expect(profileProblems({ dateOfBirth: '2010-12-07' }, today)).toEqual({});
    expect(profileProblems({ dateOfBirth: '1946-12-07' }, today)).toEqual({});
    expect(profileProblems({ dateOfBirth: '1945-12-07' }, today)).toEqual({
      dateOfBirth: 'age_range',
    });
    expect(profileProblems({ dateOfBirth: '2027-01-01' }, today)).toEqual({
      dateOfBirth: 'birth_future',
    });
  });

  it('refuses a joining day before the person was 16', () => {
    const born = { dateOfBirth: '2005-06-15' };
    expect(profileProblems({ ...born, joinedOn: '1950-01-01' }, today)).toEqual({
      joinedOn: 'joined_too_young',
    });
    expect(profileProblems({ ...born, joinedOn: '2021-06-14' }, today)).toEqual({
      joinedOn: 'joined_too_young',
    });
    expect(profileProblems({ ...born, joinedOn: '2021-06-15' }, today)).toEqual({});
  });

  it('refuses a future joining day, odd experience, a bad pincode and the same phone', () => {
    expect(
      profileProblems(
        {
          joinedOn: '2026-12-08',
          experienceYears: 61,
          pincode: '012345',
          alternatePhone: '+919800000000',
          mainPhone: '+919800000000',
        },
        today,
      ),
    ).toEqual({
      joinedOn: 'joined_future',
      experienceYears: 'experience_range',
      pincode: 'pincode_invalid',
      alternatePhone: 'alternate_same',
    });
    expect(profileProblems({ experienceYears: 2.5 }, today)).toEqual({
      experienceYears: 'experience_range',
    });
  });
});

describe('livesNearSite', () => {
  it('is near with the same pincode or the same city', () => {
    expect(livesNearSite({ pincode: '416416' }, { pincode: '416 416' })).toBe(true);
    expect(livesNearSite({ city: 'Sangli ' }, { city: 'sangli' })).toBe(true);
    expect(livesNearSite({ pincode: '416416', city: 'Sangli' }, { pincode: '416415' })).toBe(false);
  });
  it('is never near on blanks', () => {
    expect(livesNearSite({ pincode: '', city: '' }, { pincode: '', city: '' })).toBe(false);
    expect(livesNearSite({}, {})).toBe(false);
  });
});
