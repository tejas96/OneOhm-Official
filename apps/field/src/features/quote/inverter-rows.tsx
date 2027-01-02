import type { Product } from '@oneohm/api-contracts';
import {
  type ElectricPhase,
  EMPTY_INVERTER_ROW,
  type InverterRow,
  inverterWarnings,
  MAX_INVERTER_MODELS,
  MAX_INVERTERS_PER_MODEL,
  phaseShort,
  rowsTotalW,
} from '@oneohm/domain';
import {
  Button,
  ChoiceChips,
  Field,
  PressableScale,
  SearchPicker,
  Text,
  useTheme,
} from '@oneohm/mobile-ui';
import { X } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { QUOTE } from '@/copy/quote';
import { QUOTE_SYSTEM } from '@/copy/quote-system';
import { CountRow } from './count-row';
import { productName, productOptions, SEARCH_WORDS, thousands } from './products';
import { SystemWarningList } from './system-warning-list';

/**
 * The quote's inverters: picked by Auto, or by hand with one row per model and how many.
 * Shows the total AC rating against the panels and warns when something does not fit.
 */
export function InverterRows({
  rows,
  onChange,
  auto,
  inverters,
  capacityWp,
  needsBattery,
  sitePhase,
  error,
}: {
  readonly rows: readonly InverterRow[];
  /** Null goes back to Auto. */
  readonly onChange: (rows: readonly InverterRow[] | null) => void;
  readonly auto: boolean;
  readonly inverters: readonly Product[];
  /** The panels' DC size; 0 when not known yet. */
  readonly capacityWp: number;
  readonly needsBattery: boolean;
  readonly sitePhase: ElectricPhase | null;
  readonly error?: string | undefined;
}) {
  const copy = QUOTE.inverters;
  const modes = QUOTE_SYSTEM.inverters;
  const shown = rows.length > 0 ? rows : [EMPTY_INVERTER_ROW];
  // "5 kW · 1-ph": the phase shows when the catalog has it.
  const options = productOptions(
    inverters,
    (product) =>
      [
        product.ratedW ? thousands(product.ratedW, 'kW') : null,
        product.phase ? phaseShort(product.phase) : null,
      ]
        .filter(Boolean)
        .join(' · ') || undefined,
  );
  const update = (index: number, next: Partial<InverterRow>) =>
    onChange(shown.map((row, at) => (at === index ? { ...row, ...next } : row)));
  const totalW = rowsTotalW(shown, inverters);
  return (
    <Field label={copy.label} hint={auto ? modes.autoHint : undefined} error={error}>
      <View style={styles.rows}>
        <ChoiceChips
          kind="segmented"
          label={modes.mode}
          choices={[
            { value: 'auto', label: modes.auto },
            { value: 'manual', label: modes.manual },
          ]}
          value={auto ? 'auto' : 'manual'}
          onChange={(mode) => onChange(mode === 'auto' ? null : shown)}
        />
        {shown.map((row, index) => {
          const product = inverters.find((entry) => entry.id === row.productId);
          const name = product ? productName(product) : copy.row(index + 1);
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: rows are positional
            <View key={index} style={styles.rows}>
              <View style={styles.row}>
                <View style={styles.flex}>
                  <SearchPicker
                    label={copy.row(index + 1)}
                    value={row.productId}
                    options={options}
                    onChange={(productId) => update(index, { productId })}
                    words={SEARCH_WORDS}
                    invalid={Boolean(error)}
                  />
                </View>
                {shown.length > 1 ? (
                  <RemoveRow
                    label={copy.remove(name)}
                    onPress={() => onChange(shown.filter((_, at) => at !== index))}
                  />
                ) : null}
              </View>
              <CountRow
                title={modes.howMany}
                label={copy.count(name)}
                value={Number(row.quantity) || 1}
                max={MAX_INVERTERS_PER_MODEL}
                onChange={(quantity) => update(index, { quantity: String(quantity) })}
              />
            </View>
          );
        })}
        {shown.length < MAX_INVERTER_MODELS ? (
          <Button
            label={copy.add}
            variant="quiet"
            size="sm"
            onPress={() => onChange([...shown, EMPTY_INVERTER_ROW])}
          />
        ) : null}
        {totalW > 0 ? (
          <Text variant="bodySm" tone="secondary">
            {copy.total(
              thousands(totalW, 'kW'),
              capacityWp > 0 ? thousands(capacityWp, 'kW') : null,
            )}
          </Text>
        ) : null}
        <SystemWarningList
          warnings={inverterWarnings(shown, inverters, { capacityWp, needsBattery, sitePhase })}
        />
      </View>
    </Field>
  );
}

function RemoveRow({ label, onPress }: { readonly label: string; readonly onPress: () => void }) {
  const theme = useTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.remove}
    >
      <X size={18} color={theme.colors.textSecondary} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  rows: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
  remove: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
});
