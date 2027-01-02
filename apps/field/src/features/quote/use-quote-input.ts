import type { QuotationPreviewInput } from '@oneohm/api-contracts';
import {
  dcCapacityWp,
  hasFloors,
  type InverterRow,
  picksFromRows,
  suggestInverters,
  suggestPanel,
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
  const floors = hasFloors(form.structure) ? whole(form.floors) : 0;
  const distanceKm = whole(form.distanceKm ?? '0');
  if (!site || !targetWp || !panelId || !inverters || floors === null || distanceKm === null) {
    return null;
  }
  // Out of range: no request until it is fixed; the inputs say what to change.
  if (Object.keys(quoteFormChecks(form)).length > 0) {
    return null;
  }
  const battery = form.systemType === 'on_grid' ? null : form.batteryProductId;
  return {
    propertyId: site.propertyId,
    leadId: site.leadId,
    subsidyCategory: form.category,
    households: form.category === 'society' ? whole(form.households) : null,
    systemType: form.systemType,
    targetWp,
    panelCount: form.panelCount,
    panelProductId: panelId,
    inverters,
    batteryProductId: battery,
    batteryQuantity: battery ? form.batteryQuantity : 1,
    structureType: form.structure,
    floors,
    distanceKm,
    dcCableMeters: Number(form.dcCableMeters) || null,
    acCableMeters: Number(form.acCableMeters) || null,
    discountPaise: rupeesToPaise(form.discount),
    extras: [...form.extras],
    costing: form.costing,
  };
}

/** Catalog choices plus the live preview, debounced so typing never floods the API. */
export function useQuotePreview(
  site: QuoteSite | null,
  form: QuoteForm,
  /** Floors, phase or distance still loading: a price now would change by itself. */
  siteLoading: boolean,
) {
  const products = useQuery({
    queryKey: keys.products,
    queryFn: () => unwrap(api.catalog.listProducts({ query: {} })),
  });
  const catalog = useMemo(() => {
    const active = (products.data ?? []).filter((product) => product.active);
    const on = (category: string) => active.filter((product) => product.category === category);
    return {
      products: active,
      panels: on('panel'),
      inverters: on('inverter'),
      batteries: on('battery'),
    };
  }, [products.data]);
  // The same start as the web form: the cheapest panel the category needs.
  const panelId = form.panelId ?? suggestPanel(catalog.panels, form.category)?.id ?? null;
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
  const input = siteLoading ? null : buildQuoteInput(site, form, panelId, inverterRows);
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
