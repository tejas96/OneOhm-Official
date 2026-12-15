import { describe, expect, it } from 'vitest';
import { productCreateSchema, productUpdateSchema } from './settings.schema';

const panel = {
  sku: 'PNL-610',
  name: 'Bifacial 610',
  brand: 'Waaree',
  category: 'panel' as const,
  unit: 'nos' as const,
  wattageWp: 610,
  ratedW: null,
  dcr: true,
  pricePaise: 1_500_000,
  costPaise: 1_200_000,
  taxRateBp: 500,
  warrantyYears: 12,
  active: true,
};

const issues = (result: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) =>
  result.error?.issues.map((issue) => issue.path.join('.')) ?? [];

describe('product specification fields', () => {
  it('accepts a panel with a range and performance warranty', () => {
    const parsed = productCreateSchema.parse({
      ...panel,
      modelNumber: ' WSMDi-610 ',
      description: '',
      minWattageWp: 600,
      maxWattageWp: 620,
      performanceWarrantyYears: 30,
    });
    expect(parsed).toMatchObject({ modelNumber: 'WSMDi-610', description: null });
  });

  it('sells goods only: a service is priced in the rate card', () => {
    for (const category of ['installation', 'transport', 'liaisoning'])
      expect(issues(productCreateSchema.safeParse({ ...panel, category }))).toEqual(['category']);
  });

  it('keeps text fields short', () => {
    expect(
      issues(productCreateSchema.safeParse({ ...panel, modelNumber: 'x'.repeat(61) })),
    ).toContain('modelNumber');
    expect(
      issues(productCreateSchema.safeParse({ ...panel, description: 'x'.repeat(301) })),
    ).toContain('description');
    expect(issues(productCreateSchema.safeParse({ ...panel, voltage: 'x'.repeat(41) }))).toContain(
      'voltage',
    );
  });

  it('keeps the wattage range 100–1000 and around the panel wattage', () => {
    expect(issues(productCreateSchema.safeParse({ ...panel, minWattageWp: 99 }))).toContain(
      'minWattageWp',
    );
    expect(issues(productCreateSchema.safeParse({ ...panel, maxWattageWp: 1001 }))).toContain(
      'maxWattageWp',
    );
    expect(issues(productCreateSchema.safeParse({ ...panel, minWattageWp: 615 }))).toContain(
      'minWattageWp',
    );
    expect(issues(productCreateSchema.safeParse({ ...panel, maxWattageWp: 605 }))).toContain(
      'maxWattageWp',
    );
  });

  it('needs performance years 1–40 and at least the product years', () => {
    expect(
      issues(productCreateSchema.safeParse({ ...panel, performanceWarrantyYears: 0 })),
    ).toContain('performanceWarrantyYears');
    expect(
      issues(productCreateSchema.safeParse({ ...panel, performanceWarrantyYears: 41 })),
    ).toContain('performanceWarrantyYears');
    expect(
      issues(productCreateSchema.safeParse({ ...panel, performanceWarrantyYears: 10 })),
    ).toContain('performanceWarrantyYears');
  });

  it('checks inverter phase and MPPT channels', () => {
    const inverter = { ...panel, category: 'inverter' as const, wattageWp: null, ratedW: 5000 };
    expect(
      productCreateSchema.safeParse({
        ...inverter,
        phase: 'single',
        mpptCount: 2,
        voltage: '230 V',
      }).success,
    ).toBe(true);
    expect(issues(productCreateSchema.safeParse({ ...inverter, phase: 'two' }))).toContain('phase');
    expect(issues(productCreateSchema.safeParse({ ...inverter, mpptCount: 25 }))).toContain(
      'mpptCount',
    );
    expect(issues(productCreateSchema.safeParse({ ...inverter, mpptCount: 0 }))).toContain(
      'mpptCount',
    );
  });

  it('checks only what a partial edit sends', () => {
    expect(productUpdateSchema.safeParse({ minWattageWp: 600 }).success).toBe(true);
    expect(
      issues(productUpdateSchema.safeParse({ minWattageWp: 620, maxWattageWp: 600 })),
    ).toContain('maxWattageWp');
  });
});
