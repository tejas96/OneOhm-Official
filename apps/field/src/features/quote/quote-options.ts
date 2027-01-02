import type { ElectricPhase } from '@oneohm/domain';
import { useEffect, useState } from 'react';

/**
 * What a quick quote is priced for: a property on record, or (propertyId null) a fresh
 * lead or new site, priced from the category and the numbers typed on the phone.
 */
export interface QuoteSite {
  readonly propertyId: string | null;
  readonly leadId: string | null;
  readonly title: string;
  readonly subtitle: string;
  readonly subsidyCategory: 'individual' | 'society' | 'commercial';
  readonly households: number | null;
  readonly floors: number | null;
  /** The supply at the site, when recorded: inverters and panels are checked against it. */
  readonly phase: ElectricPhase | null;
  readonly sanctionedLoadW: number | null;
  /** The size the lead asked for. */
  readonly sizeWp: number | null;
}

export const SIZE_CHOICES_KW = ['2', '3', '3.3', '5', '7.5', '10'] as const;

/** Parses "5", "5.4" or "5,4" kW into watts-peak; null when not a usable size. */
export function parseKw(value: string): number | null {
  const kw = Number.parseFloat(value.replace(',', '.'));
  if (!Number.isFinite(kw) || kw < 0.5 || kw > 2000) return null;
  return Math.round(kw * 1000);
}

/** Keeps the digits and the point of a typed amount or length. */
export const decimalText = (text: string) => text.replace(/[^\d.]/g, '');

/** Rupees typed by a person ("5,000", "99.50") into paise. */
export function rupeesToPaise(value: string): number {
  const rupees = Number(decimalText(value));
  return Number.isFinite(rupees) ? Math.round(rupees * 100) : 0;
}

/** The value after it has stopped changing for `delayMs` (live preview without flooding). */
export function useDebounced<T>(value: T, delayMs = 350): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return settled;
}
