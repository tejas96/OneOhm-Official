import type { CostingDetailInput, QuotationCosting } from '@oneohm/api-contracts';
import { Button, StatusPill, Text, useTheme } from '@oneohm/mobile-ui';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { QUOTE_COSTING } from '@/copy/quote-costing';
import type { RateOption } from './list-editor';

/** What every part of the site detail gets: its own detail, what was used, the rates. */
export interface DetailPartProps {
  readonly detail: CostingDetailInput;
  readonly used: NonNullable<QuotationCosting['used']>;
  readonly rates: readonly RateOption[];
  readonly set: (next: Partial<CostingDetailInput>) => void;
}

/** One part of the detail, with a way back to the site type's defaults once changed. */
export function DetailBlock({
  title,
  hint,
  changed,
  onReset,
  children,
}: {
  readonly title: string;
  readonly hint: string;
  readonly changed: boolean;
  readonly onReset: () => void;
  readonly children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.block, { borderTopColor: colors.borderSubtle }]}>
      <View style={styles.head}>
        <Text variant="titleMd" style={styles.flex}>
          {title}
        </Text>
        <StatusPill
          tone={changed ? 'done' : 'neutral'}
          label={changed ? QUOTE_COSTING.measured : QUOTE_COSTING.defaults}
          size="sm"
        />
      </View>
      <Text variant="bodySm" tone="secondary">
        {hint}
      </Text>
      {children}
      {changed ? (
        <Button label={QUOTE_COSTING.reset} variant="quiet" size="sm" onPress={onReset} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: 12, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 16 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  flex: { flex: 1 },
});
