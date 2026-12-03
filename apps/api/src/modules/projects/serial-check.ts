import { type DatabaseExecutor, products, stockSerials } from '@oneohm/database';
import { and, eq } from 'drizzle-orm';

/** The serial facts that name units the store sends to site, by product category. */
const CATEGORY_OF: Readonly<Record<string, string>> = {
  module_serial_numbers: 'panel',
  inverter_serial_number: 'inverter',
  battery_serial_number: 'battery',
};

/** "A1, A2\nA3" → ["A1", "A2", "A3"]: one per line, or separated by commas or spaces. */
export const splitSerials = (value: string): string[] =>
  value
    .split(/[\s,;]+/)
    .map((serial) => serial.trim())
    .filter(Boolean);

const listed = (serials: readonly string[]) =>
  serials.length > 3
    ? `${serials.slice(0, 3).join(', ')} and ${serials.length - 3} more`
    : serials.join(', ');

/**
 * QA F26: the serials recorded at installation go on the warranty record and the subsidy
 * papers, so each one must be a unit the store sent to this project. A kind of unit the
 * store sent none of (bought on site, say) is not checked. Returns messages by fact key.
 */
export async function serialProblems(
  db: DatabaseExecutor,
  projectId: string,
  facts: Readonly<Record<string, string>>,
  keys: readonly string[] = Object.keys(CATEGORY_OF),
): Promise<Record<string, string>> {
  const asked = keys.filter((key) => CATEGORY_OF[key] && facts[key]?.trim());
  if (asked.length === 0) return {};
  const sent = await db
    .select({ serial: stockSerials.serial, category: products.category })
    .from(stockSerials)
    .innerJoin(products, eq(products.id, stockSerials.productId))
    .where(and(eq(stockSerials.projectId, projectId), eq(stockSerials.status, 'dispatched')));
  const problems: Record<string, string> = {};
  for (const key of asked) {
    const known = new Set(
      sent
        .filter((row) => row.category === CATEGORY_OF[key])
        .map((row) => row.serial.trim().toUpperCase()),
    );
    if (known.size === 0) continue;
    const typed = splitSerials(facts[key] ?? '');
    const unknown = typed.filter((serial) => !known.has(serial.toUpperCase()));
    if (unknown.length > 0) {
      problems[key] =
        `${listed(unknown)} ${unknown.length === 1 ? 'was' : 'were'} not sent to this site. Use the serials on the delivery challan.`;
      continue;
    }
    const seen = new Set<string>();
    const twice = typed.find((serial) => {
      const upper = serial.toUpperCase();
      if (seen.has(upper)) return true;
      seen.add(upper);
      return false;
    });
    if (twice) problems[key] = `${twice} is entered twice.`;
  }
  return problems;
}
