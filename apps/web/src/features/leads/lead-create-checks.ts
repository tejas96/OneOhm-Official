import { MAX_SYSTEM_WP } from '@oneohm/domain';
import { type CheckKey, followUpProblem, isIndianMobile } from '@/lib/forms/checks';

type LeadCheck = CheckKey | 'minChars' | 'maxKw';

/** What the form checks before sending; the API checks again. */
export function leadProblems(values: {
  readonly name: string;
  readonly phone: string;
  readonly city: string;
  readonly nextActionOn: string;
  readonly nextActionTime: string;
  /** The size as typed, and in watts (null when it is empty or not a size). */
  readonly kw: string;
  readonly wp: number | null;
}): Record<string, LeadCheck> {
  const found: Record<string, LeadCheck> = {};
  if (values.name.length < 2) found.name = 'minChars';
  if (!values.phone.trim()) found.phone = 'required';
  else if (!isIndianMobile(values.phone)) found.phone = 'mobile';
  if (values.city.length < 2) found.city = 'minChars';
  const followUp = followUpProblem(values.nextActionOn, values.nextActionTime || null);
  if (followUp) found[followUp.field === 'date' ? 'nextActionOn' : 'nextActionTime'] = followUp.key;
  if (values.kw && values.wp === null) found.estimatedWp = 'positiveNumber';
  if (values.wp !== null && values.wp > MAX_SYSTEM_WP) found.estimatedWp = 'maxKw';
  return found;
}
