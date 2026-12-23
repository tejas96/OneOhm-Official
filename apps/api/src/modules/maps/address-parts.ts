import type { AddressPlace } from '@oneohm/api-contracts';

export interface AddressComponent {
  readonly longText?: unknown;
  readonly types?: unknown;
}

const wordsOf = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u);
const same = (left: string, right: string) => left.toLowerCase() === right.toLowerCase();
/** "RMF3+94V": Google's grid code, no help on an envelope. */
const PLUS_CODE = /^[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3}$/i;
const PINCODE = /^[1-9]\d{5}$/;

const typesOf = (part: AddressComponent): string[] =>
  Array.isArray(part.types) ? part.types.filter((type) => typeof type === 'string') : [];
const textOf = (part: AddressComponent | undefined): string | null =>
  typeof part?.longText === 'string' && part.longText.trim() ? part.longText.trim() : null;

/**
 * The town of an address. Google names joined towns as one ("Sangli Miraj Kupwad"); when
 * a smaller area of the address is one of them, that is the town people write.
 */
function townOf(parts: readonly AddressComponent[]): string | null {
  const locality = textOf(parts.find((part) => typesOf(part).includes('locality')));
  if (!locality) return null;
  const towns = wordsOf(locality);
  if (towns.length < 3) return locality;
  const areas = parts.filter((part) =>
    typesOf(part).some((type) => type === 'neighborhood' || type.startsWith('sublocality')),
  );
  const town = areas
    .map(textOf)
    .find((area) => area !== null && towns.includes(area.toLowerCase()));
  return town ?? locality;
}

/**
 * The form's fields from Google's address: the street line without what has a box of its
 * own (town, state, PIN code, country). What Google does not know is null.
 */
export function addressParts(
  parts: readonly AddressComponent[],
  formatted: string,
): Pick<AddressPlace, 'addressLine' | 'city' | 'district' | 'state' | 'pincode'> {
  const named = (type: string) => textOf(parts.find((part) => typesOf(part).includes(type)));
  const city = townOf(parts);
  const state = named('administrative_area_level_1');
  const country = named('country');
  const postal = named('postal_code')?.replace(/\s/g, '') ?? null;
  const pincode = postal && PINCODE.test(postal) ? postal : null;
  const ownBox = [city, named('locality'), state, country, pincode].filter((text) => text !== null);
  const line = formatted
    .split(',')
    .map((piece) => piece.trim())
    .filter(
      (piece) =>
        piece !== '' &&
        !PLUS_CODE.test(piece) &&
        !ownBox.some((text) => same(piece, text)) &&
        !(state && pincode && same(piece, `${state} ${pincode}`)),
    )
    .join(', ');
  return {
    addressLine: line || city,
    city,
    // India: level 3 is the district, level 2 the division ("Pune Division").
    district: named('administrative_area_level_3') ?? named('administrative_area_level_2'),
    state,
    pincode,
  };
}

/** Smaller than a town: only then does the PIN code at its centre belong to it. */
export const isSmallerThanTown = (parts: readonly AddressComponent[]): boolean =>
  parts.some((part) =>
    typesOf(part).some((type) =>
      /^(premise|subpremise|street_number|route|landmark|neighborhood|sublocality)/.test(type),
    ),
  );
