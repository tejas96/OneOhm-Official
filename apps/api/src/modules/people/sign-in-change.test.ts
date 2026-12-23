import { describe, expect, it } from 'vitest';
import { changesSignIn } from './sign-in-change';

const saved = { email: 'asha@oneohm.in', phone: '+919000000001', employeeCode: 'OH-7' };

describe('changesSignIn', () => {
  it('sees a new mobile number, email or employee ID', () => {
    expect(changesSignIn({ phone: '+919000000002' }, saved)).toBe(true);
    expect(changesSignIn({ email: 'other@oneohm.in' }, saved)).toBe(true);
    expect(changesSignIn({ employeeCode: 'OH-8' }, saved)).toBe(true);
  });

  it('sees a detail taken away and a password reset', () => {
    expect(changesSignIn({ email: null }, saved)).toBe(true);
    expect(changesSignIn({ requireNewPassword: true }, saved)).toBe(true);
  });

  it('lets the same details be sent again with another change', () => {
    expect(changesSignIn({ ...saved, email: 'Asha@OneOhm.in', designation: 'Lead' }, saved)).toBe(
      false,
    );
    expect(changesSignIn({ designation: 'Lead' }, saved)).toBe(false);
  });
});
