import type { PurchaseOrderData } from '@oneohm/api-contracts';
import { products, projects, vendors } from '@oneohm/database';
import { isWholeUnit } from '@oneohm/domain';
import { eq, inArray } from 'drizzle-orm';
import { assertMoneyDate, assertNearDueDate } from '../../common/dates';
import { invalid } from '../../common/http/errors';
import type { Database } from '../../config/core.module';
import { assertNotCancelled } from '../projects/project-open';

/** Panels, sets and pairs come whole: 2.5 of them could never be received in full. */
export function wholeUnitProblem(unit: string, quantity: number): string | null {
  return isWholeUnit(unit) && !Number.isInteger(quantity) ? 'Use a whole number.' : null;
}

/** The vendor, project, dates and lines on a new order, checked before writing. */
export async function checkOrderInput(db: Database, input: PurchaseOrderData): Promise<void> {
  const [vendor] = await db.select().from(vendors).where(eq(vendors.id, input.vendorId));
  if (!vendor?.active) throw invalid('Pick an active vendor.', { vendorId: 'Pick a vendor.' });
  if (input.projectId) {
    const [project] = await db
      .select({ id: projects.id })
      .from(projects)
      .where(eq(projects.id, input.projectId));
    if (!project) throw invalid('That project was not found.', { projectId: 'Pick a project.' });
    await assertNotCancelled(db, project.id);
  }
  assertMoneyDate(input.orderDate, 'orderDate');
  if (input.expectedOn) {
    if (input.expectedOn < input.orderDate) {
      throw invalid('Delivery cannot be before the order.', {
        expectedOn: 'Pick a date on or after the order date.',
      });
    }
    assertNearDueDate(input.expectedOn, 'expectedOn');
  }
  const problems: Record<string, string> = {};
  for (const [index, line] of input.lines.entries()) {
    const whole = wholeUnitProblem(line.unit, line.quantity);
    if (whole) problems[`lines.${index}.quantity`] = whole;
    if (line.ratePaise <= 0) problems[`lines.${index}.ratePaise`] = 'Enter a rate above ₹0.';
  }
  if (Object.keys(problems).length > 0) throw invalid('Some lines need fixing.', problems);
  const productIds = input.lines.flatMap((line) => (line.productId ? [line.productId] : []));
  if (productIds.length > 0) {
    const found = await db
      .select({ id: products.id })
      .from(products)
      .where(inArray(products.id, productIds));
    if (found.length !== new Set(productIds).size) throw invalid('A line has an unknown product.');
  }
}
