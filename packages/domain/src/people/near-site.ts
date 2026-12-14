import { cleanDigits } from './identity-numbers';

/** A place by its pincode and city, either may be missing. */
export interface PlaceHint {
  readonly pincode?: string | null | undefined;
  readonly city?: string | null | undefined;
}

const cityKey = (city: string | null | undefined) =>
  (city ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

/**
 * "Lives near the site" (assign dialog hint): the person's home has the site's pincode,
 * or is in the same city. A hint only; it never changes who is suggested.
 */
export function livesNearSite(site: PlaceHint, home: PlaceHint): boolean {
  const sitePin = cleanDigits(site.pincode ?? '');
  if (sitePin !== '' && sitePin === cleanDigits(home.pincode ?? '')) return true;
  const siteCity = cityKey(site.city);
  return siteCity !== '' && siteCity === cityKey(home.city);
}
