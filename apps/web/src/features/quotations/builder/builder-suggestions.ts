import type { Product } from '@oneohm/api-contracts';
import { type ElectricPhase, suggestPanel } from '@oneohm/domain';
import { dcCapacityWp, sameRows, suggestInverters } from '../inverter-rows-state';
import type { BuilderState } from './builder-state';

/**
 * The panel and inverters suggested for the size, unless a person (or the quotation being
 * revised) already chose them. It must run on the newest state, inside `setState`: read from
 * an older render it wrote the suggestion over the quoted products (QA A-37).
 */
export function withSuggestions(
  state: BuilderState,
  products: { readonly panels: readonly Product[]; readonly inverters: readonly Product[] },
  sitePhase: ElectricPhase | null = null,
): BuilderState {
  const panelProductId = state.panelChosen
    ? state.panelProductId
    : (suggestPanel(products.panels, state.subsidyCategory)?.id ?? null);
  const suggested = state.inverterChosen
    ? state.inverters
    : suggestInverters(
        products.inverters,
        dcCapacityWp(
          state.targetKw,
          products.panels.find((panel) => panel.id === panelProductId),
        ),
        state.systemType,
        sitePhase,
      );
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
