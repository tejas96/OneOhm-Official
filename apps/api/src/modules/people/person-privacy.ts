import type { Person } from '@oneohm/api-contracts';
import type { Actor } from '../../common/auth/actor';

/** Personal details only HR and the person themself see (spec 2026-12-07). */
function privateProfile(profile: Person['profile'], open: boolean): Person['profile'] {
  if (!profile || open) return profile;
  const {
    dateOfBirth: _dob,
    gender: _gender,
    addressLine: _line,
    city: _city,
    state: _state,
    pincode: _pincode,
    ...shared
  } = profile;
  return shared;
}

/**
 * A person's home or base place is private: only people.manage holders and the person
 * themself see it, and the same for date of birth, gender and address. Monthly pay is for
 * them, finance (who pay it) and the person themself. Everyone else gets the person without
 * these.
 */
export function personFor(actor: Pick<Actor, 'userId' | 'capabilities'>, person: Person): Person {
  const { capabilities } = actor;
  const self = actor.userId === person.id;
  const hr = capabilities.has('people.manage');
  const finance =
    capabilities.has('finance.approve_payments') || capabilities.has('finance.record_payments');
  const { base, monthlyPayPaise, profile, ...rest } = person;
  return {
    ...rest,
    ...(hr || self ? { base } : {}),
    ...(hr || finance || self ? { monthlyPayPaise } : {}),
    ...(profile ? { profile: privateProfile(profile, hr || self) } : {}),
  };
}
