import { builderProblems } from '@oneohm/domain';
// Relative, so the unit tests (no path aliases) can load it.
import { QUOTE } from '../../copy/quote';
import type { QuoteForm } from './quote-form';

/** A whole number typed as digits only; null for anything else. */
export function whole(value: string): number | null {
  const text = value.trim();
  if (!/^\d+$/.test(text)) return null;
  const parsed = Number.parseInt(text, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

/**
 * The typed numbers that cannot be right, by the same rules as the web form, keyed like the
 * request's fields so they show under the same inputs as the server's messages.
 */
export function quoteFormChecks(form: QuoteForm): Readonly<Record<string, string>> {
  const problems = builderProblems({
    targetKw: form.sizeKw.replace(',', '.'),
    floors: form.floors,
    distanceKm: form.distanceKm ?? '0',
    discountRupees: form.discount,
    households: form.households,
    subsidyCategory: form.category,
    inverters: form.inverters ?? [],
    structureType: form.structure,
    dcCableMeters: form.dcCableMeters,
    acCableMeters: form.acCableMeters,
  });
  return Object.fromEntries(
    Object.entries(problems).map(([field, problem]) => [field, QUOTE.checks[problem]]),
  );
}
