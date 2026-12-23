import type { AddressPlace, AddressSuggestion } from '@oneohm/api-contracts';

/** The address boxes of a site, as typed. */
export interface AddressText {
  readonly addressLine: string;
  readonly city: string;
  readonly district: string;
  readonly state: string;
  readonly pincode: string;
}

const same = (left: string, right: string) =>
  left.trim().toLowerCase() === right.trim().toLowerCase();

/** "Hotel Pearl, Sangli - Miraj Rd": the name first, unless the line already has it. */
function lineOf(picked: AddressSuggestion, line: string | null): string {
  if (!line) return picked.main;
  const has = line.split(',').some((piece) => same(piece, picked.main));
  return picked.named && !has ? `${picked.main}, ${line}` : line;
}

/** Google's joined town ("Sangli Miraj Kupwad") does not replace the one of them typed. */
function cityOf(typed: string, found: string | null): string {
  if (!found) return typed;
  const towns = found.split(/\s+/);
  return towns.length > 2 && towns.some((town) => same(town, typed)) ? typed.trim() : found;
}

/**
 * The boxes after an address is picked. The PIN code always follows the pick, empty when
 * Google has none: one left over from another address would be wrong.
 */
export function withPickedAddress(
  typed: AddressText,
  picked: AddressSuggestion,
  place: AddressPlace | null,
): AddressText {
  // The place could not be read: keep what the list showed, the rest is typed by hand.
  if (!place) {
    return { ...typed, addressLine: [picked.main, picked.secondary].filter(Boolean).join(', ') };
  }
  return {
    addressLine: lineOf(picked, place.addressLine),
    city: cityOf(typed.city, place.city),
    district: place.district ?? typed.district,
    state: place.state ?? typed.state,
    pincode: place.pincode ?? '',
  };
}
