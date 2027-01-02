import type { Product } from '@oneohm/api-contracts';
import { MAX_BATTERIES } from '@oneohm/domain';
import { Field, SearchPicker } from '@oneohm/mobile-ui';
import { QUOTE_SYSTEM } from '@/copy/quote-system';
import { CountRow } from './count-row';
import { productOptions, SEARCH_WORDS, thousands } from './products';

const NO_BATTERY = 'none';

/** "5 kW · 10 kWh" for that many of a battery, or the part that is known. */
const batterySize = (product: Product, count: number): string | undefined =>
  [
    product.ratedW ? thousands(product.ratedW * count, 'kW') : null,
    product.capacityWh ? thousands(product.capacityWh * count, 'kWh') : null,
  ]
    .filter(Boolean)
    .join(' · ') || undefined;

/** The battery model and how many of it; the total storage shows once one is picked. */
export function BatteryField({
  productId,
  quantity,
  onChange,
  batteries,
  error,
}: {
  readonly productId: string | null;
  readonly quantity: number;
  readonly onChange: (productId: string | null, quantity: number) => void;
  readonly batteries: readonly Product[];
  readonly error?: string | undefined;
}) {
  const copy = QUOTE_SYSTEM.battery;
  const product = batteries.find((entry) => entry.id === productId);
  const total = product ? batterySize(product, quantity) : undefined;
  return (
    <Field label={copy.label} hint={total ? copy.total(total) : copy.hint} error={error}>
      <SearchPicker
        label={copy.label}
        value={productId ?? NO_BATTERY}
        options={[
          { value: NO_BATTERY, label: copy.none },
          ...productOptions(batteries, (entry) => batterySize(entry, 1)),
        ]}
        onChange={(next) => (next === NO_BATTERY ? onChange(null, 1) : onChange(next, quantity))}
        words={SEARCH_WORDS}
        invalid={Boolean(error)}
      />
      {productId ? (
        <CountRow
          title={copy.count}
          label={copy.count}
          value={quantity}
          max={MAX_BATTERIES}
          onChange={(next) => onChange(productId, next)}
        />
      ) : null}
    </Field>
  );
}
