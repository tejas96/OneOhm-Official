import { type LeadSource, MAX_SYSTEM_WP } from '@oneohm/domain';
import { NEW_LEAD } from '../../copy/sales';
import { isIndianMobile } from '../../lib/form';

/** What the person types on the New lead form. */
export interface NewLeadForm {
  readonly name: string;
  readonly phone: string;
  readonly city: string;
  readonly size: string;
  readonly nextNote: string;
  readonly notes: string;
}

export const EMPTY_LEAD: NewLeadForm = {
  name: '',
  phone: '',
  city: '',
  size: '',
  nextNote: '',
  notes: '',
};

/** Where a lead can come from when a team member adds it; a reseller's is always theirs. */
export const FIELD_LEAD_SOURCES = [
  'manual',
  'referral',
  'employee',
  'whatsapp',
  'website',
  'facebook',
  'instagram',
  'google',
] as const satisfies readonly LeadSource[];

/** The size in watts; null when left empty, undefined when it is not a size. */
export function sizeWpOf(typed: string): number | null | undefined {
  const text = typed.trim().replace(',', '.');
  if (!text) return null;
  if (!/^\d+(\.\d+)?$/.test(text)) return undefined;
  const wp = Math.round(Number.parseFloat(text) * 1000);
  return wp > 0 ? wp : undefined;
}

/** What is wrong with the person and the size, by field; the API checks again. */
export function newLeadProblems(form: NewLeadForm): Record<string, string> {
  const found: Record<string, string> = {};
  if (form.name.trim().length < 2) found.name = NEW_LEAD.nameRequired;
  if (!isIndianMobile(form.phone)) found.phone = NEW_LEAD.phoneInvalid;
  if (form.city.trim().length < 2) found.city = NEW_LEAD.cityRequired;
  const wp = sizeWpOf(form.size);
  if (wp === undefined) found.estimatedWp = NEW_LEAD.sizeInvalid;
  if (wp && wp > MAX_SYSTEM_WP) found.estimatedWp = NEW_LEAD.sizeTooBig(MAX_SYSTEM_WP / 1000);
  return found;
}
