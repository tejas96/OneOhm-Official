import type { ExtraLineInput, Product } from '@oneohm/api-contracts';
import {
  type InverterRow,
  type PickedSystem,
  type QuoteSystemType,
  type StructureType,
  sizeForPanels,
  withPanel,
} from '@oneohm/domain';
import { parseKw } from './quote-options';

/** What the quick quote holds, as typed. */
export interface QuoteForm {
  readonly systemType: QuoteSystemType;
  readonly sizeKw: string;
  /** Set when the panels were counted by hand: the size then follows the count. */
  readonly panelCount: number | null;
  readonly dcr: boolean;
  readonly panelId: string | null;
  /** The inverter rows picked by hand; null is Auto, which follows the size. */
  readonly inverters: readonly InverterRow[] | null;
  readonly batteryProductId: string | null;
  readonly batteryQuantity: number;
  readonly structure: StructureType;
  readonly floors: string;
  readonly households: string;
  readonly distanceKm: string;
  readonly discount: string;
  /** Gifts, optional items, site charges and adjustments added on site. */
  readonly extras: readonly ExtraLineInput[];
}

export const EMPTY_QUOTE: QuoteForm = {
  systemType: 'on_grid',
  sizeKw: '',
  panelCount: null,
  dcr: true,
  panelId: null,
  inverters: null,
  batteryProductId: null,
  batteryQuantity: 1,
  structure: 'rcc_elevated',
  // A quick quote prices from defaults straight away (PRD 3.5); sales adjusts on site.
  floors: '1',
  households: '',
  distanceKm: '0',
  discount: '',
  extras: [],
};

/** The typed size as the shared rules read it ("3,3" is "3.3"); empty while not usable. */
export function sizeText(sizeKw: string): string {
  const watts = parseKw(sizeKw);
  return watts === null ? '' : String(watts / 1000);
}

/** The form after the panels were counted by hand. */
export const countedPanels = (count: number, panel: Product | undefined): Partial<QuoteForm> => ({
  panelCount: count,
  sizeKw: sizeForPanels(count, panel),
});

/** The form after another panel is used: a count set by hand stays and the size follows it. */
export function usedPanel(
  form: Pick<QuoteForm, 'panelCount'>,
  panel: Product | undefined,
): Partial<QuoteForm> {
  if (!panel) return {};
  const next = withPanel(form, panel);
  return {
    panelCount: next.panelCount,
    ...(next.targetKw === undefined ? {} : { sizeKw: next.targetKw }),
  };
}

/** The system on the form, for the shared warnings. */
export const pickedSystem = (
  form: QuoteForm,
  panelId: string | null,
  inverters: readonly InverterRow[],
): PickedSystem => ({
  systemType: form.systemType,
  targetKw: sizeText(form.sizeKw),
  panelProductId: panelId,
  inverters,
  batteryProductId: form.batteryProductId,
});
