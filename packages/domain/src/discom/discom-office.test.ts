import { describe, expect, it } from 'vitest';
import { officeFacts, officeLabel, officeProblem } from './discom-office';

const office = { id: 'o1', discomId: 'msedcl', active: true };

describe('officeProblem', () => {
  it("accepts one of the site's DISCOM's active offices", () => {
    expect(officeProblem(office, { discomId: 'msedcl', currentOfficeId: null })).toBeNull();
  });

  it("refuses another DISCOM's office", () => {
    expect(officeProblem(office, { discomId: 'tpc', currentOfficeId: null })).toMatch(
      /not one of this DISCOM/,
    );
  });

  it('refuses an office when the site has no DISCOM', () => {
    expect(officeProblem(office, { discomId: null, currentOfficeId: null })).toMatch(/DISCOM/);
  });

  it('lets a site keep its archived office but not pick one anew', () => {
    const archived = { ...office, active: false };
    expect(officeProblem(archived, { discomId: 'msedcl', currentOfficeId: 'o1' })).toBeNull();
    expect(officeProblem(archived, { discomId: 'msedcl', currentOfficeId: null })).toMatch(
      /archived/,
    );
  });

  it('refuses an unknown office', () => {
    expect(officeProblem(null, { discomId: 'msedcl', currentOfficeId: null })).toMatch(/not found/);
  });
});

describe('officeFacts', () => {
  it('fills the division, sub-division, circle and address', () => {
    expect(
      officeFacts({
        circle: 'Sangli',
        division: 'Sangli Urban',
        subdivision: 'Miraj',
        address: ' Vishrambag, Sangli ',
      }),
    ).toEqual({
      discom_office: 'Sangli Urban, Miraj',
      discom_circle: 'Sangli',
      discom_office_address: 'Vishrambag, Sangli',
    });
  });

  it('leaves out what is not known', () => {
    expect(
      officeFacts({ circle: 'Sangli', division: 'Sangli Urban', subdivision: null, address: null }),
    ).toEqual({ discom_office: 'Sangli Urban', discom_circle: 'Sangli' });
    expect(officeFacts(null)).toEqual({});
  });

  it('labels an office with its sub-division', () => {
    expect(officeLabel({ division: 'Kolhapur', subdivision: ' ' })).toBe('Kolhapur');
    expect(officeLabel({ division: 'Kolhapur', subdivision: 'Ichalkaranji' })).toBe(
      'Kolhapur · Ichalkaranji',
    );
  });
});
