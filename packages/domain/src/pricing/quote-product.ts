import type { ElectricPhase } from './product-fields';

/** What the quotation forms (web and phone) read from a catalog product to pick a system. */
export interface QuoteProduct {
  readonly id: string;
  readonly sku: string;
  readonly name: string;
  readonly brand: string;
  readonly active: boolean;
  readonly pricePaise: number;
  readonly wattageWp: number | null;
  readonly ratedW: number | null;
  readonly technology?: string | null | undefined;
  readonly phase?: ElectricPhase | null | undefined;
}

/** Hybrid and off-grid systems run a battery; on-grid ones do not. */
export type QuoteSystemType = 'on_grid' | 'hybrid' | 'off_grid';
