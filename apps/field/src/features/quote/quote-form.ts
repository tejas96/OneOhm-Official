import type { CostingDetailInput, ExtraLineInput, Product } from '@oneohm/api-contracts';
import {
  type InverterRow,
  type PickedSystem,
  panelOfKind,
  type QuoteSystemType,
  type StructureType,
  type SubsidyCategory,
  sizeForPanels,
  withPanel,
} from '@oneohm/domain';
import { parseKw, type QuoteSite } from './quote-options';

/** What the quick quote holds, as typed. */
export interface QuoteForm {
  /** From the site; it decides the subsidy rule and the panel to start with. */
  readonly category: SubsidyCategory;
  readonly systemType: QuoteSystemType;
  readonly sizeKw: string;
  /** Set when the panels were counted by hand: the size then follows the count. */
  readonly panelCount: number | null;
  /** The panel picked by hand; null starts with the shared suggestion. */
  readonly panelId: string | null;
  /** The inverter rows picked by hand; null is Auto, which follows the size. */
  readonly inverters: readonly InverterRow[] | null;
  readonly batteryProductId: string | null;
  readonly batteryQuantity: number;
  readonly structure: StructureType;
  readonly floors: string;
  readonly households: string;
  /** Null until typed: it then follows the site's GPS. */
  readonly distanceKm: string | null;
  /** Measured lengths; blank means the site type's default. */
  readonly dcCableMeters: string;
  readonly acCableMeters: string;
  readonly discount: string;
  /** Gifts, optional items, site charges and adjustments added on site. */
  readonly extras: readonly ExtraLineInput[];
  /** Measured runs, structure, crew and visits; null means the site type's defaults. */
  readonly costing: CostingDetailInput | null;
}

export const EMPTY_QUOTE: QuoteForm = {
  category: 'individual',
  systemType: 'on_grid',
  sizeKw: '',
  panelCount: null,
  panelId: null,
  inverters: null,
  batteryProductId: null,
  batteryQuantity: 1,
  structure: 'rcc_elevated',
  // A quick quote prices from defaults straight away (PRD 3.5); sales adjusts on site.
  floors: '1',
  households: '',
  distanceKm: null,
  dcCableMeters: '',
  acCableMeters: '',
  discount: '',
  extras: [],
  costing: null,
};

/**
 * The form once a site is picked: its category, floors, households and the lead's size. On
 * a move to another site, what was typed or measured for the one before is dropped.
 */
export function withSite(form: QuoteForm, site: QuoteSite, moved: boolean): QuoteForm {
  const base: QuoteForm = moved
    ? {
        ...form,
        floors: EMPTY_QUOTE.floors,
        households: '',
        distanceKm: null,
        dcCableMeters: '',
        acCableMeters: '',
        costing: null,
      }
    : form;
  return {
    ...base,
    category: site.subsidyCategory,
    floors: site.floors === null ? base.floors : String(site.floors),
    households: site.households === null ? base.households : String(site.households),
    sizeKw: base.sizeKw || (site.sizeWp ? String(site.sizeWp / 1000) : ''),
  };
}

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

/** The other kind of panel (DCR or not), the nearest in wattage to the one in use. */
export function switchedPanel(
  form: Pick<QuoteForm, 'panelCount'>,
  panels: readonly Product[],
  dcr: boolean,
  from: Product | undefined,
): Partial<QuoteForm> {
  const other = panelOfKind(panels, dcr, from);
  return other ? { panelId: other.id, ...usedPanel(form, other) } : {};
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
