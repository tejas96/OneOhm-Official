import { type ExtraDraft, type ExtraDraftError, takesCost, takesPrice } from '@oneohm/domain';
import { ChoiceChips, Field, Input } from '@oneohm/mobile-ui';
import { StyleSheet, View } from 'react-native';
import { QUOTE } from '@/copy/quote';
import { useCan } from '@/session/session-provider';
import { decimalText } from './quote-options';

/** Quantity, price and cost of an extra; an adjustment takes a direction and an amount. */
export function ExtraAmounts({
  draft,
  picked,
  patch,
  error,
}: {
  readonly draft: ExtraDraft;
  /** A catalog product: its price and cost are the catalog's. */
  readonly picked: boolean;
  readonly patch: (next: Partial<ExtraDraft>) => void;
  readonly error: (field: ExtraDraftError) => string | undefined;
}) {
  const copy = QUOTE.extras;
  const seesCost = useCan('quotations.approve_discount');
  const amount = (
    key: 'quantity' | 'price' | 'cost',
    label: string,
    problem: string | undefined,
    locked = false,
  ) => (
    <View style={styles.cell}>
      <Field label={label} error={problem}>
        <Input
          value={draft[key]}
          onChangeText={(text) => patch({ [key]: decimalText(text) })}
          editable={!locked}
          invalid={Boolean(problem)}
          keyboardType="decimal-pad"
          mono
          accessibilityLabel={label}
        />
      </Field>
    </View>
  );
  if (draft.kind === 'adjustment') {
    return (
      <>
        <ChoiceChips
          kind="segmented"
          label={copy.direction}
          choices={[
            { value: 'lower', label: copy.lower },
            { value: 'raise', label: copy.raise },
          ]}
          value={draft.lowers ? 'lower' : 'raise'}
          onChange={(value) => patch({ lowers: value === 'lower' })}
        />
        <View style={styles.pair}>{amount('price', copy.amount.adjustment, error('price'))}</View>
      </>
    );
  }
  // A catalog cost reaches sales as zero; the server fills in the real one.
  const showsCost = takesCost(draft.kind) && (seesCost || !picked);
  return (
    <View style={styles.pair}>
      {amount('quantity', copy.quantity, error('quantity'))}
      {takesPrice(draft.kind)
        ? amount('price', copy.amount[draft.kind], error('price'), picked)
        : null}
      {showsCost
        ? amount(
            'cost',
            picked && draft.cost === '' ? copy.costFromCatalog : copy.cost,
            error('cost') ?? error('giftCost'),
            picked,
          )
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  // Two to a row; one left over takes the whole row.
  cell: { flexGrow: 1, flexShrink: 1, flexBasis: '40%' },
});
