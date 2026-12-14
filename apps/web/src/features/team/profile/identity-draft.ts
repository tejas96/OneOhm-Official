import type { PersonIdentity, PersonIdentityInput } from '@oneohm/api-contracts';
import {
  bankProblems,
  cleanAccountNumber,
  cleanCode,
  cleanDigits,
  cleanIfsc,
  identityProblems,
} from '@oneohm/domain';

/**
 * What the Identity and bank boxes hold. Aadhaar, PAN and the account number start empty:
 * empty keeps the saved number, so the full numbers never sit in a form by default.
 */
export interface IdentityDraft {
  readonly aadhaar: string;
  readonly pan: string;
  readonly gstin: string;
  readonly bankAccountName: string;
  readonly bankAccountNumber: string;
  readonly bankAccountNumberConfirm: string;
  readonly bankIfsc: string;
  readonly bankName: string;
}

export function identityDraftFrom(identity: PersonIdentity | null): IdentityDraft {
  return {
    aadhaar: '',
    pan: '',
    gstin: identity?.gstin ?? '',
    bankAccountName: identity?.bankAccountName ?? '',
    bankAccountNumber: '',
    bankAccountNumberConfirm: '',
    bankIfsc: identity?.bankIfsc ?? '',
    bankName: identity?.bankName ?? '',
  };
}

const orNull = (value: string) => (value.trim() === '' ? null : value.trim());

/** The PUT body: typed numbers only; the plain boxes always (blank clears them). */
export function identityBodyFrom(draft: IdentityDraft): PersonIdentityInput {
  const aadhaar = cleanDigits(draft.aadhaar);
  const pan = cleanCode(draft.pan);
  const number = cleanAccountNumber(draft.bankAccountNumber);
  return {
    ...(aadhaar ? { aadhaar } : {}),
    ...(pan ? { pan } : {}),
    ...(number
      ? {
          bankAccountNumber: number,
          bankAccountNumberConfirm: cleanAccountNumber(draft.bankAccountNumberConfirm),
        }
      : {}),
    bankAccountName: orNull(draft.bankAccountName),
    bankIfsc: orNull(cleanIfsc(draft.bankIfsc)),
    bankName: orNull(draft.bankName),
    gstin: orNull(cleanCode(draft.gstin)),
  };
}

/** A problem code per box (the same rules the server applies), keyed by body field. */
export function identityDraftProblems(draft: IdentityDraft): Record<string, string> {
  const out: Record<string, string> = {};
  const identity = identityProblems({
    aadhaar: orNull(draft.aadhaar),
    pan: orNull(draft.pan),
    gstin: orNull(draft.gstin),
  });
  for (const [field, problem] of Object.entries(identity)) out[field] = problem;
  const bank = bankProblems({
    name: draft.bankAccountName,
    ifsc: draft.bankIfsc,
    number: draft.bankAccountNumber,
    confirm: draft.bankAccountNumberConfirm,
  });
  const keys = {
    name: 'bankAccountName',
    ifsc: 'bankIfsc',
    number: 'bankAccountNumber',
    confirm: 'bankAccountNumberConfirm',
  } as const;
  for (const [field, problem] of Object.entries(bank))
    out[keys[field as keyof typeof keys]] = problem;
  return out;
}
