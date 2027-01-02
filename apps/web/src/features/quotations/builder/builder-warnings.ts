import type { Product, Property } from '@oneohm/api-contracts';
import { dcCapacityWp } from '../inverter-rows-state';
import {
  batteryWarnings,
  inverterWarnings,
  loadWarnings,
  type SystemWarning,
} from '../system-warnings';
import type { BuilderState } from './builder-state';

/** Everything the system fields warn about, in their order, for the pop-up before saving. */
export function systemWarnings(
  state: BuilderState,
  catalog: { readonly panels: readonly Product[]; readonly inverters: readonly Product[] },
  site: Pick<Property, 'phase' | 'sanctionedLoadW'> | undefined,
): SystemWarning[] {
  const capacityWp = dcCapacityWp(
    state.targetKw,
    catalog.panels.find((panel) => panel.id === state.panelProductId),
  );
  return [
    ...loadWarnings(capacityWp, site?.sanctionedLoadW),
    ...inverterWarnings(state.inverters, catalog.inverters, {
      capacityWp,
      needsBattery: state.systemType !== 'on_grid',
      sitePhase: site?.phase ?? null,
    }),
    ...batteryWarnings(state.inverters, catalog.inverters, state),
  ];
}
