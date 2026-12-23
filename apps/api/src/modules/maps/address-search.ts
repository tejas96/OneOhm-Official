import type { AddressPlace, AddressSuggestion } from '@oneohm/api-contracts';
import type { GeoPoint } from '@oneohm/domain';
import { type AddressComponent, addressParts, isSmallerThanTown } from './address-parts';

const PLACES = 'https://places.googleapis.com/v1/';
const GEOCODE = 'https://maps.googleapis.com/maps/api/geocode/json';
const TIMEOUT_MS = 4_000;
/** Places near the company's base come first (Google's largest circle). */
const NEAR_BASE_M = 50_000;
/** Places with a name of their own, as against a road or an area. */
const NAMED = ['establishment', 'point_of_interest', 'premise', 'subpremise'];

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export interface AddressSearch {
  /** Null when Google cannot be asked (no key, refused or down). */
  suggest(q: string, session: string, near: GeoPoint | null): Promise<AddressSuggestion[] | null>;
  /** Null when the place cannot be read. */
  place(placeId: string, session: string): Promise<AddressPlace | null>;
}

/**
 * Finds an address as it is typed and reads the picked one, through Google's Places API
 * (New). The calls of one search share `session`, so Google bills them as one. Nothing
 * here throws: people can always type the address by hand.
 */
export function createAddressSearch(
  keys: { readonly server?: string | undefined; readonly shared?: string | undefined },
  fetchImpl: Fetch = fetch,
  onFailure: (what: string) => void = () => undefined,
): AddressSearch {
  const key = keys.server?.trim() || keys.shared?.trim() || null;

  // biome-ignore lint/suspicious/noExplicitAny: Google's JSON is read field by field.
  const ask = async (what: string, url: string, init: RequestInit = {}): Promise<any> => {
    try {
      const response = await fetchImpl(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (response.ok) return await response.json();
      onFailure(`${what}: Google answered ${response.status}`);
    } catch (error) {
      onFailure(`${what}: ${error instanceof Error ? error.name : 'no answer'}`);
    }
    return null;
  };

  /** The PIN code at a point, for a road or an area Google gives without one. */
  const pincodeAt = async (point: GeoPoint): Promise<string | null> => {
    const query = new URLSearchParams({
      latlng: `${point.latitude},${point.longitude}`,
      result_type: 'postal_code',
      language: 'en',
      key: key ?? '',
    });
    const body = await ask('PIN code', `${GEOCODE}?${query}`);
    const code = body?.results?.[0]?.address_components?.[0]?.long_name;
    return typeof code === 'string' && /^[1-9]\d{5}$/.test(code) ? code : null;
  };

  return {
    async suggest(q, session, near) {
      if (!key) return null;
      const body = await ask('Address search', `${PLACES}places:autocomplete`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'X-Goog-Api-Key': key },
        body: JSON.stringify({
          input: q,
          sessionToken: session,
          includedRegionCodes: ['in'],
          regionCode: 'in',
          languageCode: 'en',
          ...(near ? { locationBias: { circle: { center: near, radius: NEAR_BASE_M } } } : {}),
        }),
      });
      return body ? suggestionsFrom(body.suggestions) : null;
    },

    async place(placeId, session) {
      if (!key) return null;
      const query = new URLSearchParams({ sessionToken: session, languageCode: 'en' });
      const url = `${PLACES}places/${encodeURIComponent(placeId)}?${query}`;
      const body = await ask('Address', url, {
        headers: {
          'X-Goog-Api-Key': key,
          'X-Goog-FieldMask': 'formattedAddress,addressComponents,location',
        },
      });
      if (!body) return null;
      const components: AddressComponent[] = Array.isArray(body.addressComponents)
        ? body.addressComponents
        : [];
      const parts = addressParts(components, String(body.formattedAddress ?? ''));
      const { latitude, longitude } = body.location ?? {};
      const point =
        typeof latitude === 'number' && typeof longitude === 'number'
          ? { latitude, longitude }
          : null;
      const pincode =
        parts.pincode ?? (point && isSmallerThanTown(components) ? await pincodeAt(point) : null);
      return { ...parts, pincode, point };
    },
  };
}

function suggestionsFrom(list: unknown): AddressSuggestion[] {
  const found: AddressSuggestion[] = [];
  for (const item of Array.isArray(list) ? list : []) {
    const place = item?.placePrediction;
    const main = place?.structuredFormat?.mainText?.text ?? place?.text?.text;
    if (!place?.placeId || !main) continue;
    const types: unknown[] = Array.isArray(place.types) ? place.types : [];
    found.push({
      placeId: String(place.placeId),
      main: String(main),
      secondary: String(place.structuredFormat?.secondaryText?.text ?? ''),
      named: types.some((type) => NAMED.includes(String(type))),
    });
  }
  return found;
}
