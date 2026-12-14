import type { PersonIdentity, PersonIdentityInput } from '@oneohm/api-contracts';
import type { personIdentity } from '@oneohm/database';
import { lastFour, maskAadhaar, maskPan, panDigits } from '@oneohm/domain';
import type { FieldCipher } from './field-cipher';

export type IdentityRow = typeof personIdentity.$inferSelect;

interface Meta {
  readonly userId: string;
  readonly updatedBy: PersonIdentity['updatedBy'];
}

const masked = (last4: string | null, mask: (value: string) => string) =>
  last4 ? mask(last4) : null;

/** What is saved, masked: Aadhaar `XXXX XXXX 1234`, PAN `XXXXX1234X`, account `•••• 1234`. */
export function maskedIdentity(row: IdentityRow | undefined, meta: Meta): PersonIdentity {
  return {
    userId: meta.userId,
    aadhaar: masked(row?.aadhaarLast4 ?? null, maskAadhaar),
    pan: masked(row?.panLast4 ?? null, maskPan),
    bankAccountNumber: masked(row?.bankAccountLast4 ?? null, (last4) => `•••• ${last4}`),
    bankAccountName: row?.bankHolderName ?? null,
    bankIfsc: row?.bankIfsc ?? null,
    bankName: row?.bankName ?? null,
    gstin: row?.gstin ?? null,
    revealed: false,
    updatedAt: row?.updatedAt.toISOString() ?? null,
    updatedBy: meta.updatedBy,
  };
}

/** The full numbers, opened with the key. */
export function revealedIdentity(
  row: IdentityRow | undefined,
  meta: Meta,
  cipher: FieldCipher,
): PersonIdentity {
  const open = (sealed: string | null | undefined) => (sealed ? cipher.open(sealed) : null);
  return {
    ...maskedIdentity(row, meta),
    aadhaar: open(row?.aadhaarEnc),
    pan: open(row?.panEnc),
    bankAccountNumber: open(row?.bankAccountEnc),
    revealed: true,
  };
}

/** Blank counts as clearing. */
const given = (value: string | null | undefined) =>
  value === undefined ? undefined : value === null || value === '' ? null : value;

/** The columns an edit touches, numbers sealed; a missing key keeps the saved value. */
export function identityColumns(
  input: PersonIdentityInput,
  cipher: FieldCipher,
): Partial<IdentityRow> {
  const out: Partial<IdentityRow> = {};
  const aadhaar = given(input.aadhaar);
  if (aadhaar !== undefined) {
    out.aadhaarEnc = aadhaar ? cipher.seal(aadhaar) : null;
    out.aadhaarLast4 = aadhaar ? lastFour(aadhaar) : null;
  }
  const pan = given(input.pan);
  if (pan !== undefined) {
    out.panEnc = pan ? cipher.seal(pan) : null;
    out.panLast4 = pan ? panDigits(pan) : null;
  }
  const account = given(input.bankAccountNumber);
  if (account !== undefined) {
    out.bankAccountEnc = account ? cipher.seal(account) : null;
    out.bankAccountLast4 = account ? lastFour(account) : null;
  }
  const plain = {
    bankHolderName: given(input.bankAccountName),
    bankIfsc: given(input.bankIfsc),
    bankName: given(input.bankName),
    gstin: given(input.gstin),
  };
  for (const [key, value] of Object.entries(plain))
    if (value !== undefined) Object.assign(out, { [key]: value });
  return out;
}

/** Which kinds of values an edit changed, for the audit log (never the values). */
export function changedKinds(columns: Partial<IdentityRow>): string[] {
  const kinds: Record<string, readonly (keyof IdentityRow)[]> = {
    aadhaar: ['aadhaarEnc'],
    pan: ['panEnc'],
    bankAccount: ['bankAccountEnc'],
    bankDetails: ['bankHolderName', 'bankIfsc', 'bankName'],
    gstin: ['gstin'],
  };
  return Object.entries(kinds)
    .filter(([, keys]) => keys.some((key) => key in columns))
    .map(([kind]) => kind);
}
