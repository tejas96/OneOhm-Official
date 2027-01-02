import type { Lead, Property } from '@oneohm/api-contracts';
import { unwrap } from '@oneohm/mobile-ui';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { api } from '@/api/api';
import type { QuoteSite } from './quote-options';

/** A lead's site; a lead without one is priced from its category until the site is added. */
export function siteFromLead(lead: Lead): QuoteSite {
  return {
    propertyId: lead.propertyId,
    leadId: lead.id,
    title: lead.name,
    subtitle: lead.city,
    subsidyCategory: lead.subsidyCategory,
    households: null,
    floors: null,
    phase: null,
    sanctionedLoadW: null,
    sizeWp: lead.estimatedWp,
  };
}

/** A site not on record yet: priced from the category alone (floors and size typed in). */
export function newSite(
  category: QuoteSite['subsidyCategory'],
  title: string,
  subtitle: string,
): QuoteSite {
  return {
    propertyId: null,
    leadId: null,
    title,
    subtitle,
    subsidyCategory: category,
    households: null,
    floors: null,
    phase: null,
    sanctionedLoadW: null,
    sizeWp: null,
  };
}

/** The site with the facts on its record, which shape the price. */
const withRecord = (site: QuoteSite, property: Property): QuoteSite => ({
  ...site,
  subtitle: `${property.label} · ${property.city}`,
  subsidyCategory: property.subsidyCategory,
  households: property.households,
  floors: property.floors,
  phase: property.phase,
  sanctionedLoadW: property.sanctionedLoadW,
});

export const siteFromProperty = (customerName: string, property: Property): QuoteSite =>
  withRecord(
    { ...newSite(property.subsidyCategory, customerName, ''), propertyId: property.id },
    property,
  );

/**
 * The site being quoted. Opened from a lead (`?leadId=`) it starts on that lead's property.
 * However it was picked, its record and its road distance (from GPS) are read, as on the web.
 */
export function useQuoteSite(leadId: string | undefined) {
  const [picked, setSite] = useState<QuoteSite | null>(null);
  const lead = useQuery({
    queryKey: ['lead', leadId],
    queryFn: () => unwrap(api.crm.getLead({ params: { id: leadId ?? '' } })),
    enabled: Boolean(leadId),
  });
  // Each lead opened from a lead screen is applied once; picking another site later wins.
  const [applied, setApplied] = useState<string | undefined>();
  useEffect(() => {
    if (!lead.data || applied === leadId) return;
    setSite(siteFromLead(lead.data));
    setApplied(leadId);
  }, [lead.data, applied, leadId]);

  const propertyId = picked?.propertyId ?? null;
  const property = useQuery({
    queryKey: ['quote-property', propertyId],
    queryFn: () => unwrap(api.crm.getProperty({ params: { id: propertyId ?? '' } })),
    enabled: propertyId !== null,
    staleTime: 60_000,
  });
  const distance = useQuery({
    queryKey: ['site-distance', propertyId],
    queryFn: () => unwrap(api.quotations.siteDistance({ params: { id: propertyId ?? '' } })),
    enabled: propertyId !== null,
    staleTime: 5 * 60_000,
  });
  const site = useMemo(
    () => (picked && property.data ? withRecord(picked, property.data) : picked),
    [picked, property.data],
  );
  return {
    site,
    setSite,
    distance: distance.data,
    loading: lead.isLoading || property.isLoading || distance.isLoading,
  };
}
