import type { ExtraLineInput, Product } from '@oneohm/api-contracts';
import { Button, Card, formatInr, Text, useTheme } from '@oneohm/mobile-ui';
import { Plus, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SectionTitle } from '@/components/screen-header';
import { QUOTE } from '@/copy/quote';
import { ExtraSheet } from './extra-sheet';
import { GiftSwitch } from './gift-switch';

const shown = (line: ExtraLineInput) => {
  const paise = Math.round(line.quantity * line.unitPricePaise);
  return paise < 0 ? `− ${formatInr(-paise)}` : formatInr(paise);
};

/** Lines have no id until saved; what they say tells them apart. */
const lineKey = (line: ExtraLineInput) =>
  `${line.kind}:${line.description}:${line.quantity}:${line.unitPricePaise}:${line.unitCostPaise}:${line.reason}`;

/** Gifts, optional items, site charges and adjustments added on site. */
export function ExtrasBlock({
  extras,
  onChange,
  products,
  error,
}: {
  readonly extras: readonly ExtraLineInput[];
  readonly onChange: (extras: readonly ExtraLineInput[]) => void;
  readonly products: readonly Product[];
  /** The price cuts here are more than the price, say. */
  readonly error?: string | undefined;
}) {
  const theme = useTheme();
  const [adding, setAdding] = useState(false);
  const copy = QUOTE.extras;
  return (
    <View style={styles.root}>
      <SectionTitle title={copy.section} {...(extras.length > 0 ? { count: extras.length } : {})} />
      {extras.map((line, index) => (
        <Card key={lineKey(line)} style={styles.card}>
          <View style={styles.row}>
            <View style={styles.flex}>
              <Text variant="label" tone="tertiary">
                {copy.kinds[line.kind]}
              </Text>
              <Text variant="bodySm">
                {line.quantity === 1 ? line.description : `${line.quantity} × ${line.description}`}
              </Text>
              {line.reason ? (
                <Text variant="bodySm" tone="secondary">
                  {line.reason}
                </Text>
              ) : null}
            </View>
            {line.kind === 'gift' ? null : <Text variant="bodySm">{shown(line)}</Text>}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={copy.remove(line.description)}
              hitSlop={12}
              onPress={() => onChange(extras.filter((_, at) => at !== index))}
            >
              <X size={18} color={theme.colors.textSecondary} />
            </Pressable>
          </View>
          {line.kind === 'gift' ? (
            <View style={[styles.gift, { borderTopColor: theme.colors.borderSubtle }]}>
              <GiftSwitch
                on={line.addToPrice === true}
                onChange={(addToPrice) =>
                  onChange(
                    extras.map((entry, at) => (at === index ? { ...entry, addToPrice } : entry)),
                  )
                }
                costPaise={Math.round(line.quantity * line.unitCostPaise)}
              />
            </View>
          ) : null}
        </Card>
      ))}
      {error ? (
        <Text variant="bodySm" color={theme.status.overdue.fg} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <Button
        label={copy.addButton}
        variant="secondary"
        icon={<Plus size={18} color={theme.colors.textPrimary} />}
        onPress={() => setAdding(true)}
        disabled={extras.length >= 20}
      />
      <ExtraSheet
        open={adding}
        onClose={() => setAdding(false)}
        products={products}
        onAdd={(line) => onChange([...extras, line])}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 8 },
  card: { gap: 12, paddingVertical: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  gift: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12 },
  flex: { flex: 1, gap: 2 },
});
