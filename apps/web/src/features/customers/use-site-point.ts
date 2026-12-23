'use client';

import type { Property } from '@oneohm/api-contracts';
import { distanceMeters, type GeoPoint, locationChange } from '@oneohm/domain';
import { useState } from 'react';
import { pinMapValue } from '@/features/maps/pin-map-value';

export type PointSource = '' | 'map_pin' | 'typed' | 'address';

/** Nearer than this, the pin already there is the better one: no question. */
const SAME_PLACE_M = 100;

const text = (number: number | null | undefined) =>
  number === null || number === undefined ? '' : String(number);

/**
 * The site's point while its form is open. A pin on the map or typed numbers replace it.
 * The point of a picked address only fills an empty one; else `asked` holds it, with how
 * far it is, until the person moves or keeps the pin (maps design 6.2).
 */
export function useSitePoint(
  initial: Property | undefined,
  defaultPoint: GeoPoint | undefined,
): SitePoint {
  const [point, setPoint] = useState({
    latitude: text(initial?.latitude ?? defaultPoint?.latitude),
    longitude: text(initial?.longitude ?? defaultPoint?.longitude),
    source: '' as PointSource,
  });
  const [asked, setAsked] = useState<SitePoint['asked']>(null);

  const set = (next: Partial<typeof point> & { source: PointSource }) => {
    setPoint((current) => ({ ...current, ...next }));
    setAsked(null);
  };
  const place = (next: GeoPoint, source: PointSource) =>
    set({ ...pinMapValue.format({ lat: next.latitude, lng: next.longitude }), source });

  return {
    ...point,
    asked,
    type: (name, value) => set({ [name]: value, source: 'typed' }),
    place,
    offer: (next) => {
      const shown = pinMapValue.parse(point.latitude, point.longitude);
      const current = shown && { latitude: shown.lat, longitude: shown.lng };
      const saved = initial?.locationSource ?? (defaultPoint ? 'whatsapp_pin' : null);
      const change = locationChange({ point: current, source: point.source || saved }, 'address');
      // A second pick in this form corrects the first one.
      if (!current || change !== 'ask' || point.source === 'address') {
        place(next, 'address');
        return;
      }
      const distanceM = Math.round(distanceMeters(current, next));
      setAsked(distanceM > SAME_PLACE_M ? { point: next, distanceM } : null);
    },
    keep: () => setAsked(null),
  };
}

export interface SitePoint {
  readonly latitude: string;
  readonly longitude: string;
  readonly source: PointSource;
  readonly asked: { readonly point: GeoPoint; readonly distanceM: number } | null;
  readonly type: (name: 'latitude' | 'longitude', value: string) => void;
  readonly place: (point: GeoPoint, source: PointSource) => void;
  /** The point of a picked address. */
  readonly offer: (point: GeoPoint) => void;
  /** Leaves the pin where it is. */
  readonly keep: () => void;
}
