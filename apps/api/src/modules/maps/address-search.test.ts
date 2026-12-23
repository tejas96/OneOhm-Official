import { describe, expect, it, vi } from 'vitest';
import { addressParts } from './address-parts';
import { createAddressSearch } from './address-search';

const part = (types: string, longText: string) => ({ types: types.split('+'), longText });
const SANGLI = [
  part('administrative_area_level_4+political', 'Miraj'),
  part('administrative_area_level_3+political', 'Sangli'),
  part('administrative_area_level_2+political', 'Pune Division'),
  part('administrative_area_level_1+political', 'Maharashtra'),
  part('country+political', 'India'),
];

describe('addressParts', () => {
  it('takes the real town out of a joined one, and leaves it out of the street line', () => {
    const parts = [
      part('plus_code', 'RMF3+94V'),
      part('route', 'Shivneri chowk Road'),
      part('neighborhood+political', 'Miraj'),
      part('sublocality_level_1+sublocality+political', 'Brahmanpuri'),
      part('locality+political', 'Sangli Miraj Kupwad'),
      ...SANGLI,
      part('postal_code', '416410'),
    ];
    expect(
      addressParts(
        parts,
        'RMF3+94V, Shivneri chowk Rd, Miraj, Brahmanpuri, Sangli Miraj Kupwad, Maharashtra 416410, India',
      ),
    ).toEqual({
      addressLine: 'Shivneri chowk Rd, Brahmanpuri',
      city: 'Miraj',
      district: 'Sangli',
      state: 'Maharashtra',
      pincode: '416410',
    });
  });
  it('gives a village its own name as the address', () => {
    const parts = [
      part('locality+political', 'Kundalwadi'),
      ...SANGLI,
      part('postal_code', '415411'),
    ];
    expect(addressParts(parts, 'Kundalwadi, Maharashtra 415411, India')).toMatchObject({
      addressLine: 'Kundalwadi',
      city: 'Kundalwadi',
      pincode: '415411',
    });
  });
  it('leaves the town and the PIN code empty when Google does not know them', () => {
    const parts = [part('sublocality_level_1+sublocality+political', 'MIDC Kupwad'), ...SANGLI];
    expect(addressParts(parts, 'MIDC Kupwad, Maharashtra, India')).toEqual({
      addressLine: 'MIDC Kupwad',
      city: null,
      district: 'Sangli',
      state: 'Maharashtra',
      pincode: null,
    });
  });
});

type Call = (url: string, init?: RequestInit) => Promise<Response>;
const SESSION = '3519edfe-0f75-4a30-bfe4-7cbd89340b2c';
const ROAD = {
  formattedAddress: 'Midc Kupwad Rd, Sangli, Tuljainagar, Sangli Miraj Kupwad, Maharashtra, India',
  addressComponents: [
    part('route', 'Midc Kupwad Road'),
    part('neighborhood+political', 'Sangli'),
    part('locality+political', 'Sangli Miraj Kupwad'),
    ...SANGLI,
  ],
  location: { latitude: 16.87, longitude: 74.6 },
};
const PIN = { status: 'OK', results: [{ address_components: [{ long_name: '416436' }] }] };

describe('createAddressSearch', () => {
  it('asks for India only, near the base, and passes the session on', async () => {
    const fetchImpl = vi.fn<Call>(async () =>
      Response.json({
        suggestions: [
          {
            placePrediction: {
              placeId: 'p1',
              types: ['establishment'],
              structuredFormat: {
                mainText: { text: 'Hotel Pearl' },
                secondaryText: { text: 'Sangli' },
              },
            },
          },
          { placePrediction: { placeId: 'p2', types: ['route'], text: { text: '5th Lane' } } },
          { queryPrediction: { text: { text: 'hotels' } } },
        ],
      }),
    );
    const base = { latitude: 16.876612, longitude: 74.584478 };
    const search = createAddressSearch({ shared: 'k' }, fetchImpl);
    expect(await search.suggest('hotel pearl', SESSION, base)).toEqual([
      { placeId: 'p1', main: 'Hotel Pearl', secondary: 'Sangli', named: true },
      { placeId: 'p2', main: '5th Lane', secondary: '', named: false },
    ]);
    const sent = JSON.parse(String(fetchImpl.mock.calls[0]?.[1]?.body));
    expect(sent).toMatchObject({
      sessionToken: SESSION,
      includedRegionCodes: ['in'],
      locationBias: { circle: { center: base } },
    });
  });
  it('looks the PIN code up for a road that comes without one', async () => {
    const fetchImpl = vi.fn<Call>(async (url) =>
      Response.json(url.includes('geocode') ? PIN : ROAD),
    );
    expect(await createAddressSearch({ server: 's' }, fetchImpl).place('p1', SESSION)).toEqual({
      addressLine: 'Midc Kupwad Rd, Tuljainagar',
      city: 'Sangli',
      district: 'Sangli',
      state: 'Maharashtra',
      pincode: '416436',
      point: { latitude: 16.87, longitude: 74.6 },
    });
    expect(String(fetchImpl.mock.calls[0]?.[0])).toContain(`sessionToken=${SESSION}`);
  });
  it('does not guess one PIN code for a whole town', async () => {
    const town = {
      ...ROAD,
      addressComponents: [part('locality+political', 'Kolhapur'), ...SANGLI],
      formattedAddress: 'Kolhapur, Maharashtra, India',
    };
    const fetchImpl = vi.fn<Call>(async () => Response.json(town));
    const place = await createAddressSearch({ shared: 'k' }, fetchImpl).place('p1', SESSION);
    expect(place?.pincode).toBeNull();
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
  it('says it cannot search with no key, a refusal or no answer, and never throws', async () => {
    const unused = vi.fn<Call>();
    expect(await createAddressSearch({}, unused).suggest('abc', SESSION, null)).toBeNull();
    expect(await createAddressSearch({ server: ' ' }, unused).place('p1', SESSION)).toBeNull();
    expect(unused).not.toHaveBeenCalled();
    const failed = vi.fn();
    const refused = vi.fn<Call>(async () => new Response('no', { status: 403 }));
    expect(
      await createAddressSearch({ shared: 'k' }, refused, failed).suggest('abc', SESSION, null),
    ).toBeNull();
    expect(failed).toHaveBeenCalledWith('Address search: Google answered 403');
    const down = vi.fn<Call>(async () => {
      throw new DOMException('late', 'TimeoutError');
    });
    expect(
      await createAddressSearch({ shared: 'k' }, down, failed).place('p1', SESSION),
    ).toBeNull();
  });
});
