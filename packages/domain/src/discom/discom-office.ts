/**
 * A DISCOM's office as sites and reports use it (Settings → DISCOMs → Offices). The
 * in-charge people are not here: they stay with staff who have DISCOM desk access.
 */
export interface OfficeOnSite {
  readonly id: string;
  readonly discomId: string;
  readonly circle: string;
  readonly division: string;
  readonly subdivision: string | null;
  readonly address: string | null;
  readonly active: boolean;
}

/** "Sangli Urban", or "Sangli Urban · Miraj" with its sub-division. */
export function officeLabel(office: {
  readonly division: string;
  readonly subdivision: string | null;
}): string {
  const sub = office.subdivision?.trim();
  return sub ? `${office.division} · ${sub}` : office.division;
}

/**
 * Why a site cannot name this office, or null. It must be one of the site's DISCOM's
 * offices; an archived office is only kept by a site that already has it.
 */
export function officeProblem(
  office: Pick<OfficeOnSite, 'id' | 'discomId' | 'active'> | null,
  site: { readonly discomId: string | null; readonly currentOfficeId: string | null },
): string | null {
  if (!office) return 'That DISCOM office was not found.';
  if (!site.discomId) return 'Pick the DISCOM before its office.';
  if (office.discomId !== site.discomId) return "That office is not one of this DISCOM's offices.";
  if (!office.active && office.id !== site.currentOfficeId)
    return 'That office is archived. Pick another one.';
  return null;
}

/**
 * The report facts that follow from the site's office (e.g. "To, Executive Engineer,
 * Sangli Urban Division"). Empty when the site names no office, so the facts are typed.
 */
export function officeFacts(
  office: Pick<OfficeOnSite, 'circle' | 'division' | 'subdivision' | 'address'> | null,
): Record<string, string> {
  if (!office) return {};
  const facts: Record<string, string> = {
    discom_office: officeLabel(office).replace(' · ', ', '),
    discom_circle: office.circle,
  };
  const address = office.address?.trim();
  if (address) facts.discom_office_address = address;
  return facts;
}

/** The DISCOM an office picker opens on: the one most customer sites use, else the first. */
export function busiestDiscom<T extends { readonly siteCount?: number | undefined }>(
  discoms: readonly T[],
): T | undefined {
  return discoms.reduce<T | undefined>(
    (best, discom) => (best && (best.siteCount ?? 0) >= (discom.siteCount ?? 0) ? best : discom),
    undefined,
  );
}
