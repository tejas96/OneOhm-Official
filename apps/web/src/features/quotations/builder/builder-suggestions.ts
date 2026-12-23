import type { Product } from '@oneohm/api-contracts';
import { suggestPanel } from '@oneohm/domain';
import { sameRows } from '../inverter-rows-state';
import { type BuilderState, suggestInverter } from './builder-state';

/**
 * The panel and inverters suggested for the size, unless a person (or the quotation being
 * revised) already chose them. It must run on the newest state, inside `setState`: read from
 * an older render it wrote the suggestion over the quoted products (QA A-37).
 */
export function withSuggestions(
  state: BuilderState,
  products: { readonly panels: readonly Product[]; readonly inverters: readonly Product[] },
): BuilderState {
  const panelProductId = state.panelChosen
    ? state.panelProductId
    : (suggestPanel(products.panels, state.subsidyCategory)?.id ?? null);
  const suggested = state.inverterChosen
    ? state.inverters
    : suggestInverter(products.inverters, state.targetKw, state.systemType);
  const inverters = sameRows(suggested, state.inverters) ? state.inverters : suggested;
  if (panelProductId === state.panelProductId && inverters === state.inverters) return state;
  return { ...state, panelProductId, inverters };
}

/** The distance from the site's GPS, until someone types it. Same rule as above. */
export function withGpsDistance(state: BuilderState, gpsKm: number): BuilderState {
  const distanceKm = String(gpsKm);
  if (state.distanceTouched || state.distanceKm === distanceKm) return state;
  return { ...state, distanceKm };
}
