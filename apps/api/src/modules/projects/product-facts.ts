import type { products } from '@oneohm/database';

type Product = typeof products.$inferSelect;

/**
 * Report facts the catalog already knows (catalog spec §1), so staff confirm them instead of
 * typing them: the panel's ALMM model, efficiency and warranties, and the inverter's MPPT
 * trackers. Unknown values are left out; staff can still change any of them on the task.
 */
export function productSpecFacts(
  panel: Product,
  mainInverter: Product | undefined,
  inverterMake: string,
): Record<string, string> {
  const facts: Record<string, string> = {};
  const model = panel.modelNumber?.trim();
  if (model) facts.module_model_number = model;
  if (panel.efficiencyBp) facts.module_efficiency = String(panel.efficiencyBp / 100);
  const warranty = [
    panel.warrantyYears ? `${panel.warrantyYears} years product` : null,
    panel.performanceWarrantyYears ? `${panel.performanceWarrantyYears} years performance` : null,
  ].filter(Boolean);
  if (warranty.length > 0) facts.module_warranty = warranty.join(', ');
  if (inverterMake) facts.inverter_make_model = inverterMake;
  if (mainInverter?.mpptCount) {
    facts.charge_controller_type = `MPPT, ${mainInverter.mpptCount} tracker${mainInverter.mpptCount > 1 ? 's' : ''}`;
  }
  return facts;
}
