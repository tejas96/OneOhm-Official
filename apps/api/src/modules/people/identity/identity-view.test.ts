import { describe, expect, it } from 'vitest';
import { FieldCipher } from './field-cipher';
import { changedKinds, type IdentityRow, identityColumns, maskedIdentity } from './identity-view';

const cipher = new FieldCipher(Buffer.alloc(32, 9).toString('base64'));

describe('identity columns', () => {
  it('seals the numbers, keeps what is shown masked, and names what changed', () => {
    const columns = identityColumns(
      { aadhaar: '234123412346', pan: 'ABCDE1234F', bankAccountNumber: '123456789012' },
      cipher,
    );
    expect(columns.aadhaarLast4).toBe('2346');
    expect(columns.panLast4).toBe('1234');
    expect(columns.bankAccountLast4).toBe('9012');
    expect(cipher.open(columns.aadhaarEnc ?? '')).toBe('234123412346');
    expect(changedKinds(columns)).toEqual(['aadhaar', 'pan', 'bankAccount']);
  });

  it('clears on null or blank and keeps a missing key', () => {
    const columns = identityColumns({ aadhaar: '', bankIfsc: null }, cipher);
    expect(columns).toEqual({ aadhaarEnc: null, aadhaarLast4: null, bankIfsc: null });
    expect(changedKinds(columns)).toEqual(['aadhaar', 'bankDetails']);
  });

  it('masks for the view', () => {
    const row = {
      aadhaarLast4: '2346',
      panLast4: '1234',
      bankAccountLast4: '9012',
      updatedAt: new Date('2026-12-07T00:00:00Z'),
    } as IdentityRow;
    expect(maskedIdentity(row, { userId: 'u1', updatedBy: null })).toMatchObject({
      aadhaar: 'XXXX XXXX 2346',
      pan: 'XXXXX1234X',
      bankAccountNumber: '•••• 9012',
      revealed: false,
    });
  });
});
