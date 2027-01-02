import type { QuotationTotals } from '@oneohm/api-contracts';
import { formatInr } from '@oneohm/mobile-ui';
import { StyleSheet, View } from 'react-native';
import { QUOTE_COSTING } from '@/copy/quote-costing';
import { Sum } from './sum';

/** From the lines to the total: contingency, discount and GST; cost and margin for managers. */
export function TotalSums({
  totals,
  showMargin,
}: {
  readonly totals: QuotationTotals;
  readonly showMargin: boolean;
}) {
  const copy = QUOTE_COSTING.sums;
  return (
    <View style={styles.sums}>
      <Sum label={copy.subtotal} value={formatInr(totals.subtotalPaise)} />
      {totals.contingencyPaise > 0 ? (
        <Sum label={copy.contingency} value={formatInr(totals.contingencyPaise)} />
      ) : null}
      {totals.discountPaise > 0 ? (
        <Sum label={copy.discount} value={`− ${formatInr(totals.discountPaise)}`} />
      ) : null}
      <Sum label={copy.tax} value={formatInr(totals.taxPaise)} />
      <Sum label={copy.total} value={formatInr(totals.totalPaise)} strong />
      {showMargin ? (
        <>
          <Sum label={copy.cost} value={formatInr(totals.costPaise)} />
          <Sum
            label={copy.margin}
            value={
              totals.marginPaise < 0
                ? `− ${formatInr(-totals.marginPaise)}`
                : formatInr(totals.marginPaise)
            }
          />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ sums: { gap: 8, paddingVertical: 12 } });
