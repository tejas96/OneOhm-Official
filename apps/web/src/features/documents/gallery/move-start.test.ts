import type { DocumentHome } from '@oneohm/api-contracts';
import { describe, expect, it } from 'vitest';
import { kindsFor, NO_HOME, startHome } from './move-start';

const home = (propertyId: string): DocumentHome => ({
  propertyId,
  projectId: null,
  title: 'Home',
  description: '',
});

describe('where the move sheet starts', () => {
  it("starts on the paper's own home, else on the only one", () => {
    expect(startHome({ propertyId: 'b' }, [home('a'), home('b')], false)).toBe('b');
    expect(startHome({ propertyId: null }, [home('a')], false)).toBe('a');
  });

  it("asks when there are several, and leaves a person's paper on no home", () => {
    expect(startHome({ propertyId: null }, [home('a'), home('b')], false)).toBe(NO_HOME);
    expect(startHome({ propertyId: null }, [home('a')], true)).toBe(NO_HOME);
    expect(startHome({ propertyId: null }, [], false)).toBe(NO_HOME);
  });

  it("offers the paper's own kind even when the customer does not keep that kind", () => {
    expect(kindsFor('site_photo')[0]).toBe('site_photo');
    expect(kindsFor('electricity_bill')).toEqual(kindsFor('other'));
  });
});
