import { initContract } from '@ts-rest/core';
import { z } from 'zod';

const c = initContract();

/**
 * What the web needs to draw a map. `browserKey` null means no Google key: keep the typed
 * inputs. `mapId` null means no vector map: the maps draw raster tiles (whole zoom steps only).
 */
export const mapsConfigSchema = z.object({
  browserKey: z.string().nullable(),
  mapId: z.string().nullable(),
});
export type MapsConfig = z.infer<typeof mapsConfigSchema>;

/** One search and its pick share this id, so Google bills them once; a new one after each pick. */
const addressSessionSchema = z
  .string()
  .regex(/^[A-Za-z0-9_-]{8,36}$/, 'Start the address search again.');

export const addressSuggestionSchema = z.object({
  placeId: z.string(),
  /** "Hotel Pearl", with the rest of the address in `secondary`. */
  main: z.string(),
  secondary: z.string(),
  /** A building or business with a name, so the name belongs in the address line. */
  named: z.boolean(),
});
export type AddressSuggestion = z.infer<typeof addressSuggestionSchema>;

/** A picked address in the parts a site needs; null for what Google does not know. */
export const addressPlaceSchema = z.object({
  addressLine: z.string().nullable(),
  city: z.string().nullable(),
  district: z.string().nullable(),
  state: z.string().nullable(),
  pincode: z.string().nullable(),
  /** Where it is; a starting point for the pin, not the roof. */
  point: z.object({ latitude: z.number(), longitude: z.number() }).nullable(),
});
export type AddressPlace = z.infer<typeof addressPlaceSchema>;

export const mapsContract = c.router({
  config: {
    method: 'GET',
    path: '/maps/config',
    responses: { 200: mapsConfigSchema },
    summary: 'The Google Maps browser key and Map ID for signed-in staff; null when not set.',
  },
  // A POST, so the address typed stays out of the logs that keep addresses of pages.
  searchAddress: {
    method: 'POST',
    path: '/maps/address-search',
    body: z.object({
      q: z.string().trim().min(3).max(200),
      session: addressSessionSchema,
    }),
    responses: {
      200: z.object({
        /** False when Google cannot be asked now: the address is typed by hand. */
        available: z.boolean(),
        suggestions: z.array(addressSuggestionSchema),
      }),
    },
    summary: 'Addresses in India matching the words, nearest the company base first.',
  },
  pickAddress: {
    method: 'GET',
    path: '/maps/addresses/:placeId',
    pathParams: z.object({ placeId: z.string().regex(/^[A-Za-z0-9_-]{5,400}$/) }),
    query: z.object({ session: addressSessionSchema }),
    responses: { 200: z.object({ place: addressPlaceSchema.nullable() }) },
    summary: 'The picked address in parts, with its point; null when it cannot be read.',
  },
});
