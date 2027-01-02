import type { ExtraLineInput, Product } from '@oneohm/api-contracts';
import {
  EMPTY_EXTRA,
  EXTRA_KINDS,
  type ExtraDraft,
  type ExtraDraftError,
  extraFromDraft,
  takesProduct,
  takesReason,
  withProduct,
} from '@oneohm/domain';
import { Button, ChoiceChips, Field, Input, SearchPicker, Sheet } from '@oneohm/mobile-ui';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { COMMON } from '@/copy/common';
import { QUOTE } from '@/copy/quote';
import { ExtraAmounts } from './extra-amounts';
import { GiftSwitch } from './gift-switch';
import { productOptions, SEARCH_WORDS } from './products';
import { rupeesToPaise } from './quote-options';

const TYPED = 'typed';

/**
 * Add an extra on site (PRD 3.5, 3.9): a gift, an optional item, a charge this site
 * needs, or an adjustment. Anything that changes the price or cost needs a reason.
 */
export function ExtraSheet({
  open,
  onClose,
  onAdd,
  products,
}: {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onAdd: (line: ExtraLineInput) => void;
  /** Everything on sale, for optional items and gifts. */
  readonly products: readonly Product[];
}) {
  const copy = QUOTE.extras;
  const [draft, setDraft] = useState<ExtraDraft>(EMPTY_EXTRA);
  const [errors, setErrors] = useState<readonly ExtraDraftError[]>([]);
  useEffect(() => {
    if (!open) return;
    setDraft(EMPTY_EXTRA);
    setErrors([]);
  }, [open]);
  const patch = (next: Partial<ExtraDraft>) => setDraft((current) => ({ ...current, ...next }));
  const error = (field: ExtraDraftError) =>
    errors.includes(field) ? copy.errors[field] : undefined;
  const picked = draft.productId !== null && takesProduct(draft.kind);
  const add = () => {
    const result = extraFromDraft(draft);
    if ('errors' in result) {
      setErrors(result.errors);
      return;
    }
    onAdd(result.line);
    onClose();
  };
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={copy.title}
      description={copy.hints[draft.kind]}
      closeLabel={COMMON.close}
      footer={<Button label={copy.add} onPress={add} fullWidth />}
    >
      <View style={styles.root}>
        <ChoiceChips
          label={copy.kind}
          choices={EXTRA_KINDS.map((value) => ({ value, label: copy.kinds[value] }))}
          value={draft.kind}
          onChange={(kind) => patch({ kind })}
        />
        {takesProduct(draft.kind) ? (
          <Field label={copy.product} hint={copy.productHint}>
            <SearchPicker
              label={copy.product}
              value={draft.productId ?? TYPED}
              options={[
                { value: TYPED, label: copy.typed },
                ...productOptions(products, (product) => product.sku),
              ]}
              onChange={(id) =>
                setDraft((current) =>
                  withProduct(
                    current,
                    products.find((product) => product.id === id),
                  ),
                )
              }
              words={SEARCH_WORDS}
            />
          </Field>
        ) : null}
        <Field label={copy.description} error={error('description')}>
          <Input
            value={draft.description}
            onChangeText={(description) => patch({ description })}
            editable={!picked}
            maxLength={160}
            invalid={Boolean(error('description'))}
            accessibilityLabel={copy.description}
          />
        </Field>
        <ExtraAmounts draft={draft} picked={picked} patch={patch} error={error} />
        {draft.kind === 'gift' ? (
          <GiftSwitch
            on={draft.addToPrice}
            onChange={(addToPrice) => patch({ addToPrice })}
            costPaise={Math.round(rupeesToPaise(draft.cost) * (Number(draft.quantity) || 0))}
          />
        ) : null}
        {takesReason(draft.kind) ? (
          <Field label={copy.reason} error={error('reason')}>
            <Input
              value={draft.reason}
              onChangeText={(reason) => patch({ reason })}
              multiline
              maxLength={300}
              invalid={Boolean(error('reason'))}
              accessibilityLabel={copy.reason}
            />
          </Field>
        ) : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  root: { gap: 16 },
});
