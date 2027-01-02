import type { InverterRow } from '@oneohm/domain';
import { ChoiceChips, Field, Input } from '@oneohm/mobile-ui';
import { StyleSheet, View } from 'react-native';
import { COMMON } from '@/copy/common';
import { QUOTE } from '@/copy/quote';
import type { QuoteForm } from './quote-form';
import type { QuoteSite } from './quote-options';
import { type QuoteCatalog, SystemInputs } from './system-inputs';
import { structureChoices, useStructureKinds } from './use-structure-kinds';

/** Size, panels, inverter, mounting and the few site numbers pricing needs. */
export function QuoteInputs({
  form,
  patch,
  catalog,
  inverterRows,
  panelId,
  site,
  errors = {},
}: {
  readonly form: QuoteForm;
  readonly patch: (patch: Partial<QuoteForm>) => void;
  readonly catalog: QuoteCatalog;
  /** The rows priced: the ones picked by hand, or Auto's. */
  readonly inverterRows: readonly InverterRow[];
  /** The panel priced, to check the inverters against. */
  readonly panelId: string | null;
  readonly site: QuoteSite | null;
  /** Messages keyed by the request's fields (targetWp, floors, distanceKm…). */
  readonly errors?: Readonly<Record<string, string>>;
}) {
  const society = site?.subsidyCategory === 'society';
  const structureKinds = useStructureKinds();
  return (
    <View style={styles.root}>
      <SystemInputs
        form={form}
        patch={patch}
        catalog={catalog}
        inverterRows={inverterRows}
        panelId={panelId}
        site={site}
        errors={errors}
      />
      <Field label={QUOTE.structure} error={errors.structureType}>
        <ChoiceChips
          label={QUOTE.structure}
          choices={structureChoices(structureKinds.data, form.structure)}
          value={form.structure}
          onChange={(value) => patch({ structure: value })}
        />
      </Field>
      <View style={styles.pair}>
        <View style={styles.flex}>
          <Field label={QUOTE.floors} hint={QUOTE.floorsHint} error={errors.floors}>
            <Input
              value={form.floors}
              onChangeText={(value) => patch({ floors: value })}
              keyboardType="number-pad"
              maxLength={2}
              invalid={Boolean(errors.floors)}
              mono
              accessibilityLabel={QUOTE.floors}
            />
          </Field>
        </View>
        {society ? (
          <View style={styles.flex}>
            <Field label={QUOTE.households} error={errors.households}>
              <Input
                value={form.households}
                onChangeText={(value) => patch({ households: value })}
                keyboardType="number-pad"
                maxLength={5}
                invalid={Boolean(errors.households)}
                mono
                accessibilityLabel={QUOTE.households}
              />
            </Field>
          </View>
        ) : null}
      </View>
      <Field label={QUOTE.distance} hint={QUOTE.distanceHint} error={errors.distanceKm}>
        <Input
          value={form.distanceKm}
          onChangeText={(value) => patch({ distanceKm: value })}
          keyboardType="number-pad"
          maxLength={4}
          invalid={Boolean(errors.distanceKm)}
          mono
          accessibilityLabel={QUOTE.distance}
        />
      </Field>
      <Field
        label={QUOTE.discount}
        hint={QUOTE.discountHint}
        optional={COMMON.optional}
        error={errors.discountPaise}
      >
        <Input
          value={form.discount}
          onChangeText={(value) => patch({ discount: value })}
          keyboardType="number-pad"
          maxLength={9}
          invalid={Boolean(errors.discountPaise)}
          mono
          accessibilityLabel={QUOTE.discount}
        />
      </Field>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 18 },
  pair: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
});
