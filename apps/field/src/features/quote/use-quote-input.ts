import type { QuotationPreviewInput } from '@oneohm/api-contracts';
import {
  dcCapacityWp,
  type InverterRow,
  picksFromRows,
  suggestInverters,
  systemWarnings,
} from '@oneohm/domain';
import { unwrap } from '@oneohm/mobile-ui';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { api, keys } from '@/api/api';
import { quoteFormChecks, whole } from './quote-checks';
import { pickedSystem, type QuoteForm, sizeText } from './quote-form';
import { parseKw, type QuoteSite, rupeesToPaise, useDebounced } from './quote-options';

/** The pricing request, once the site and every number pricing needs are filled in. */
export function buildQuoteInput(
  site: QuoteSite | null,
  form: QuoteForm,
  panelId: string | null,
  inverterRows: readonly InverterRow[],
): QuotationPreviewInput | null {
  const inverters = picksFromRows(inverterRows);
  const targetWp = parseKw(form.sizeKw);
  const floors = whole(form.floors);
  const distanceKm = whole(form.distanceKm);
  if (!site || !targetWp || !panelId || !inverters || floors === null || distanceKm === null) {
    return null;
  }
  // Out of range: no request until it is fixed; the inputs say what to change.
  if (Object.keys(quoteFormChecks(form, site.subsidyCategory === 'society')).length > 0) {
    return null;
  }
  const battery = form.systemType === 'on_grid' ? null : form.batteryProductId;
  return {
    propertyId: site.propertyId,
    leadId: site.leadId,
    subsidyCategory: site.subsidyCategory,
    households: site.subsidyCategory === 'society' ? whole(form.households) : null,
    systemType: form.systemType,
    targetWp,
    panelProductId: panelId,
    inverters,
    batteryProductId: battery,
    batteryQuantity: battery ? form.batteryQuantity : 1,
    structureType: form.structure,
    floors,
    distanceKm,
    discountPaise: rupeesToPaise(form.discount),
    extras: [...form.extras],
  };
}

/** Catalog choices plus the live preview, debounced so typing never floods the API. */
export function useQuotePreview(site: QuoteSite | null, form: QuoteForm) {
  const products = useQuery({
    queryKey: keys.products,
    queryFn: () => unwrap(api.catalog.listProducts({ query: {} })),
  });
  const catalog = useMemo(() => {
    const on = (category: string) =>
      (products.data ?? []).filter((product) => product.category === category && product.active);
    return { panels: on('panel'), inverters: on('inverter'), batteries: on('battery') };
  }, [products.data]);
  const panelId =
    form.panelId ?? catalog.panels.find((panel) => panel.dcr === form.dcr)?.id ?? null;
  const capacityWp = dcCapacityWp(
    sizeText(form.sizeKw),
    catalog.panels.find((panel) => panel.id === panelId),
  );
  const sitePhase = site?.phase ?? null;
  const auto = useMemo(
    () => suggestInverters(catalog.inverters, capacityWp, form.systemType, sitePhase),
    [catalog.inverters, capacityWp, form.systemType, sitePhase],
  );
  const inverterRows = form.inverters ?? auto;
  const input = buildQuoteInput(site, form, panelId, inverterRows);
  const settled = useDebounced(input);
  const preview = useQuery({
    queryKey: ['quote-preview', settled],
    queryFn: () =>
      unwrap(api.quotations.previewQuotation({ body: settled as QuotationPreviewInput })),
    enabled: settled !== null,
    placeholderData: keepPreviousData,
    retry: false,
  });
  return {
    catalog,
    inverterRows,
    /** What to check about the system, once more before it is saved. */
    warnings: systemWarnings(pickedSystem(form, panelId, inverterRows), catalog, site ?? undefined),
    panelId,
    input,
    ready: input !== null,
    preview,
  };
}
