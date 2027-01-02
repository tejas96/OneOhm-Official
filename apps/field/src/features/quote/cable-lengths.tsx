import { Field, Input } from '@oneohm/mobile-ui';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { QUOTE } from '@/copy/quote';
import { Disclosure } from './disclosure';
import type { QuoteForm } from './quote-form';
import { decimalText } from './quote-options';

const LENGTHS = [
  { field: 'dcCableMeters', label: QUOTE.dcCable },
  { field: 'acCableMeters', label: QUOTE.acCable },
] as const;

/** Measured cable lengths, optional: blank keeps the site type's default. */
export function CableLengths({
  form,
  patch,
  errors,
}: {
  readonly form: QuoteForm;
  readonly patch: (patch: Partial<QuoteForm>) => void;
  readonly errors: Readonly<Record<string, string>>;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Disclosure label={QUOTE.measured} open={open} onToggle={() => setOpen((current) => !current)}>
      <View style={styles.pair}>
        {LENGTHS.map(({ field, label }) => (
          <View key={field} style={styles.flex}>
            <Field label={label} hint={QUOTE.cableHint} error={errors[field]}>
              <Input
                value={form[field]}
                onChangeText={(text) => patch({ [field]: decimalText(text) })}
                keyboardType="decimal-pad"
                maxLength={8}
                invalid={Boolean(errors[field])}
                mono
                accessibilityLabel={label}
              />
            </Field>
          </View>
        ))}
      </View>
    </Disclosure>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
});
