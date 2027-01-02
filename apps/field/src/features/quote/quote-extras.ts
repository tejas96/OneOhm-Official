import type { ExtraLineInput } from '@oneohm/api-contracts';
import { type ExtraKind, extraNeedsReason } from '@oneohm/domain';

/** What the "Add an extra" sheet holds, as typed. */
export interface ExtraForm {
  readonly kind: ExtraKind;
  readonly description: string;
  /** Rupees: the price for an item or charge, the amount of an adjustment. */
  readonly amount: string;
  /** Rupees: what a gift or charge costs OneOhm. */
  readonly cost: string;
  readonly lowers: boolean;
  /** Gifts only: the price carries the cost; the customer never sees the amount. */
  readonly addToPrice: boolean;
  readonly reason: string;
}

export const EMPTY_EXTRA_FORM: ExtraForm = {
  kind: 'gift',
  description: '',
  amount: '',
  cost: '',
  lowers: true,
  addToPrice: false,
  reason: '',
};

export type ExtraProblem = 'description' | 'amount' | 'cost' | 'giftCost' | 'reason';

export const rupees = (text: string): number | null => {
  if (text.trim() === '') return 0;
  const value = Number(text.replace(/[,\s₹]/g, ''));
  return Number.isFinite(value) && value >= 0 ? Math.round(value * 100) : null;
};

export const takesAmount = (kind: ExtraKind) => kind !== 'gift';
export const takesCost = (kind: ExtraKind) => kind === 'gift' || kind === 'charge';

/** The line to price, or the fields to fix first. Anything but an optional item needs a reason. */
export function extraFromForm(
  form: ExtraForm,
): { readonly line: ExtraLineInput } | { readonly problems: readonly ExtraProblem[] } {
  const amount = rupees(form.amount);
  const cost = rupees(form.cost);
  const charged = form.kind === 'gift' && form.addToPrice;
  const checks: readonly [ExtraProblem, boolean][] = [
    ['description', form.description.trim().length < 2],
    ['amount', amount === null || (form.kind === 'adjustment' && amount === 0)],
    ['cost', cost === null],
    ['giftCost', charged && cost === 0],
    ['reason', extraNeedsReason(form.kind) && form.reason.trim().length < 3],
  ];
  const problems = checks.filter(([, failed]) => failed).map(([field]) => field);
  if (problems.length > 0 || amount === null || cost === null) return { problems };
  const lowered = form.kind === 'adjustment' && form.lowers;
  return {
    line: {
      kind: form.kind,
      productId: null,
      description: form.description.trim(),
      quantity: 1,
      unit: form.kind === 'adjustment' || form.kind === 'charge' ? 'job' : 'nos',
      unitPricePaise: takesAmount(form.kind) ? (lowered ? -amount : amount) : 0,
      unitCostPaise: takesCost(form.kind) ? cost : 0,
      reason: form.reason.trim(),
      ...(charged ? { addToPrice: true } : {}),
    },
  };
}
