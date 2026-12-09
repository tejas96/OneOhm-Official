import { describe, expect, it } from 'vitest';
import { discomOfficeInputSchema } from './discom-office.schema';
import { stockLocationInputSchema } from './inventory.schema';

describe('discomOfficeInputSchema', () => {
  it('stores Indian mobiles as +91 and blanks as null', () => {
    const office = discomOfficeInputSchema.parse({
      circle: ' Sangli ',
      division: 'Sangli Urban',
      subdivision: '',
      divisionInchargePhone: '98765 43210',
      circleInchargePhone: '',
    });
    expect(office).toMatchObject({
      circle: 'Sangli',
      subdivision: null,
      divisionInchargePhone: '+919876543210',
      circleInchargePhone: null,
      active: true,
    });
  });

  it('needs the circle and division, and a real mobile', () => {
    const result = discomOfficeInputSchema.safeParse({
      circle: '',
      division: 'Sangli Urban',
      divisionInchargePhone: '12345',
    });
    expect(result.success).toBe(false);
    const fields = result.error?.flatten().fieldErrors ?? {};
    expect(Object.keys(fields).sort()).toEqual(['circle', 'divisionInchargePhone']);
  });
});

describe('stockLocationInputSchema contact', () => {
  it('keeps the store contact with its mobile as +91', () => {
    const store = stockLocationInputSchema.parse({
      code: 'main',
      name: 'Main store',
      contactName: 'Ravi',
      contactPhone: '+91 98765-43210',
      contactEmail: ' Store@Example.in ',
    });
    expect(store).toMatchObject({
      code: 'MAIN',
      contactName: 'Ravi',
      contactPhone: '+919876543210',
      contactEmail: 'store@example.in',
    });
  });

  it('leaves the contact empty when none is given, and refuses a bad email', () => {
    expect(stockLocationInputSchema.parse({ code: 'S2', name: 'Store two' })).toMatchObject({
      contactName: null,
      contactPhone: null,
      contactEmail: null,
    });
    expect(
      stockLocationInputSchema.safeParse({ code: 'S2', name: 'Store two', contactEmail: 'x@' })
        .success,
    ).toBe(false);
  });
});
