import type { QuotationTotals } from '@oneohm/api-contracts';
import { Field, formatInr, Input, Text } from '@oneohm/mobile-ui';
import { StyleSheet, View } from 'react-native';
import { COMMON } from '@/copy/common';
import { QUOTE } from '@/copy/quote';
import { decimalText } from './quote-options';

/** A discount in rupees, and what part of the price it is. */
export function DiscountField({
  value,
  onChange,
  totals,
  error,
}: {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly totals: QuotationTotals | undefined;
  readonly error: string | undefined;
}) {
  const discount = totals?.discountPaise ?? 0;
  const before = (totals?.totalPaise ?? 0) + discount;
  return (
    <View style={styles.root}>
      <Field
        label={QUOTE.discount}
        hint={QUOTE.discountHint}
        optional={COMMON.optional}
        error={error}
      >
        <Input
          value={value}
          onChangeText={(text) => onChange(decimalText(text))}
          keyboardType="decimal-pad"
          maxLength={12}
          invalid={Boolean(error)}
          mono
          accessibilityLabel={QUOTE.discount}
        />
      </Field>
      {discount > 0 ? (
        <Text variant="bodySm" tone="secondary">
          {QUOTE.discountShare(formatInr(discount), ((100 * discount) / before).toFixed(1))}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ root: { gap: 8 } });
