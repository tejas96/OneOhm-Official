import { describe, expect, it } from 'vitest';
import { DEFAULT_ROLES } from '../identity/default-roles';
import { isPrivatePaper, privatePaperReach } from './private-papers';

const reachOf = (key: string) => {
  const role = DEFAULT_ROLES.find((one) => one.key === key);
  if (!role) throw new Error(`No role ${key}`);
  return privatePaperReach((capability) => role.capabilities.includes(capability));
};

describe('private papers', () => {
  it('covers ID, income, bank and subsidy papers, and the report that prints the Aadhaar', () => {
    for (const category of ['customer_kyc', 'income_proof', 'bank_loan', 'subsidy'])
      expect(isPrivatePaper({ category })).toBe(true);
    expect(isPrivatePaper({ category: 'statutory_report', reportKey: 'wcr' })).toBe(true);
    expect(isPrivatePaper({ category: 'statutory_report', reportKey: 'dcr' })).toBe(false);
    for (const category of ['electricity_bill', 'site_photo', 'quotation', 'other'])
      expect(isPrivatePaper({ category, reportKey: null })).toBe(false);
  });

  it('opens them to the roles whose work needs them', () => {
    for (const key of ['loan', 'liaisoning', 'execution', 'accounts', 'admin', 'super_admin'])
      expect(reachOf(key), key).toBe('all');
  });

  it('lets sales collect them until there is a project', () => {
    expect(reachOf('sales')).toBe('before_project');
  });

  it('keeps everyone else to their own', () => {
    for (const key of ['hr', 'marketing', 'store', 'dispatch', 'procurement', 'service'])
      expect(reachOf(key), key).toBe('own');
    for (const key of ['ic_partner', 'reseller']) expect(reachOf(key), key).toBe('own');
  });
});
