import type { RateKind } from '@oneohm/domain';
import { Button, Field, PressableScale, SearchPicker, Text, useTheme } from '@oneohm/mobile-ui';
import { Plus, Trash2 } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { QUOTE_COSTING } from '@/copy/quote-costing';
import { SEARCH_WORDS } from '../products';

export interface RateOption {
  readonly key: string;
  readonly label: string;
  readonly kind: RateKind;
  readonly unit: string;
}

export const firstRate = (rates: readonly RateOption[], kind: RateKind) =>
  rates.find((rate) => rate.kind === kind)?.key ?? '';

/** Picks one rate line of the given kinds, by its name and unit. */
export function RatePicker({
  rates,
  kinds,
  value,
  onChange,
  label,
  none,
}: {
  readonly rates: readonly RateOption[];
  readonly kinds: readonly RateKind[];
  readonly value: string;
  readonly onChange: (key: string) => void;
  readonly label: string;
  /** A first choice for "nothing", given back as an empty key. */
  readonly none?: string;
}) {
  const options = rates
    .filter((rate) => kinds.includes(rate.kind) || rate.key === value)
    .map((rate) => ({ value: rate.key, label: rate.label, description: rate.unit }));
  return (
    <Field label={label}>
      <SearchPicker
        label={label}
        value={none === undefined ? value || null : value}
        options={none === undefined ? options : [{ value: '', label: none }, ...options]}
        onChange={onChange}
        words={SEARCH_WORDS}
      />
    </Field>
  );
}

/** Rows with a remove button each and an add button below: routes, parts, crew, equipment. */
export function ListEditor<T>({
  title,
  items,
  onChange,
  blank,
  max,
  addLabel,
  emptyLabel,
  children,
}: {
  /** What one row is: "Route 1". */
  readonly title: string;
  readonly items: readonly T[];
  readonly onChange: (items: T[]) => void;
  readonly blank: () => T;
  /** Most rows the API takes. */
  readonly max: number;
  readonly addLabel: string;
  readonly emptyLabel: string;
  readonly children: (item: T, update: (next: T) => void) => ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.list}>
      {items.length === 0 ? (
        <Text variant="bodySm" tone="tertiary">
          {emptyLabel}
        </Text>
      ) : null}
      {items.map((item, index) => (
        <View
          // biome-ignore lint/suspicious/noArrayIndexKey: rows are positional
          key={index}
          style={[styles.item, { borderColor: colors.borderSubtle }]}
        >
          <View style={styles.head}>
            <Text variant="label" tone="secondary">
              {`${title} ${index + 1}`}
            </Text>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={`${QUOTE_COSTING.remove}: ${title} ${index + 1}`}
              onPress={() => onChange(items.filter((_, at) => at !== index))}
              style={styles.remove}
            >
              <Trash2 size={18} color={colors.textSecondary} />
            </PressableScale>
          </View>
          {children(item, (next) =>
            onChange(items.map((entry, at) => (at === index ? next : entry))),
          )}
        </View>
      ))}
      {items.length < max ? (
        <Button
          label={addLabel}
          variant="secondary"
          size="sm"
          icon={<Plus size={16} color={colors.textPrimary} />}
          onPress={() => onChange([...items, blank()])}
        />
      ) : null}
    </View>
  );
}

/** Two fields side by side. */
export function Pair({ children }: { readonly children: readonly ReactNode[] }) {
  return (
    <View style={styles.pair}>
      {children.map((child, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: two fixed places
        <View key={index} style={styles.flex}>
          {child}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  item: { gap: 12, borderWidth: 1, borderRadius: 14, padding: 12 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  remove: { width: 40, height: 36, alignItems: 'flex-end', justifyContent: 'center' },
  pair: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
});
