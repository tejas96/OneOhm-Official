import { ELECTRIC_PHASES, PRODUCT_FIELD_LIMITS as L, productFieldProblems } from '@oneohm/domain';
import { z } from 'zod';

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use at most ${max} characters.`)
    .transform((value) => value || null)
    .nullable()
    .optional();

const wattage = z
  .number()
  .int()
  .min(L.minWattageWp, `Use at least ${L.minWattageWp} Wp.`)
  .max(L.maxWattageWp, `Use at most ${L.maxWattageWp} Wp.`)
  .nullable()
  .optional();

/**
 * The catalog's added specification fields (catalog spec §1). Model and description fit
 * every category; the wattage range and performance years are for panels; phase, MPPT and
 * voltage for inverters; storage for batteries. Fields of another category are cleared on save.
 */
export const productSpecShape = {
  modelNumber: optionalText(L.modelNumber),
  description: optionalText(L.description),
  minWattageWp: wattage,
  maxWattageWp: wattage,
  performanceWarrantyYears: z
    .number()
    .int()
    .min(1, 'Use at least 1 year.')
    .max(L.performanceYears, `Use at most ${L.performanceYears} years.`)
    .nullable()
    .optional(),
  phase: z.enum(ELECTRIC_PHASES).nullable().optional(),
  mpptCount: z
    .number()
    .int()
    .min(1, 'Use at least 1.')
    .max(L.mpptCount, `Use at most ${L.mpptCount}.`)
    .nullable()
    .optional(),
  voltage: optionalText(L.voltage),
  capacityWh: z
    .number()
    .int()
    .positive()
    .max(L.capacityWh, 'Use at most 5000 kWh.')
    .nullable()
    .optional(),
};

/** The range holds the panel wattage; the performance warranty is at least the product's. */
export function productFieldsAgree(
  product: Parameters<typeof productFieldProblems>[0],
  context: z.RefinementCtx,
): void {
  for (const [path, message] of Object.entries(productFieldProblems(product)))
    context.addIssue({ code: 'custom', path: [path], message });
}
