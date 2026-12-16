import { ELECTRIC_PHASES, LINE_CATEGORIES } from '@oneohm/domain';
import { z } from 'zod';
import { idSchema, paiseSchema } from '../common/primitives';

export const productSchema = z.object({
  id: idSchema,
  sku: z.string(),
  name: z.string(),
  brand: z.string(),
  category: z.enum(LINE_CATEGORIES),
  unit: z.string(),
  wattageWp: z.number().int().nullable(),
  ratedW: z.number().int().nullable(),
  dcr: z.boolean(),
  pricePaise: paiseSchema,
  costPaise: paiseSchema,
  taxRateBp: z.number().int(),
  /** Specifications printed on quotations (PRD 3.5); efficiency in basis points. */
  efficiencyBp: z.number().int().nullable().optional(),
  technology: z.string().nullable().optional(),
  warrantyYears: z.number().int().nullable().optional(),
  /** Catalog spec §1: model and a short hint for pickers (all categories). */
  modelNumber: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  /** Panels: the batch wattage range and the maker's performance warranty. */
  minWattageWp: z.number().int().nullable().optional(),
  maxWattageWp: z.number().int().nullable().optional(),
  performanceWarrantyYears: z.number().int().nullable().optional(),
  /** Inverters: output phase, MPPT channels and voltage. */
  phase: z.enum(ELECTRIC_PHASES).nullable().optional(),
  mpptCount: z.number().int().nullable().optional(),
  voltage: z.string().nullable().optional(),
  /** Batteries: storage in watt-hours. */
  capacityWh: z.number().int().nullable().optional(),
  /** Goes up with every save; send it back so an older form cannot overwrite a newer one. */
  version: z.number().int().optional(),
  /** The maker's datasheet, when uploaded. */
  datasheet: z.object({ id: idSchema, name: z.string() }).nullable().optional(),
  /** Printed on tax invoices (QA bug 25). */
  hsnSac: z.string().nullable().optional(),
  active: z.boolean(),
});
export type Product = z.infer<typeof productSchema>;

export const discomSchema = z.object({
  id: idSchema,
  code: z.string(),
  name: z.string(),
  state: z.string(),
  expectedDays: z.number().int(),
  active: z.boolean(),
  /** Customer sites on this DISCOM (in the list only): pickers open on the busiest one. */
  siteCount: z.number().int().min(0).optional(),
});
export type Discom = z.infer<typeof discomSchema>;

export const companySchema = z.object({
  legalName: z.string(),
  brandName: z.string(),
  fullAddress: z.string(),
  shortAddress: z.string(),
  gstin: z.string(),
  email: z.string(),
  phones: z.array(z.string()),
  signatoryName: z.string(),
  signatoryDesignation: z.string(),
  signatoryPhone: z.string(),
  signatoryEmail: z.string(),
  quotationValidityDays: z.number().int(),
  /** The base location distances to sites are measured from (PRD 3.9 B). */
  baseLatitude: z.number().nullable().optional(),
  baseLongitude: z.number().nullable().optional(),
  /** HSN/SAC code per line category, for invoice lines with no product code. */
  hsnSacByCategory: z.record(z.string(), z.string()).optional(),
});
export type Company = z.infer<typeof companySchema>;
