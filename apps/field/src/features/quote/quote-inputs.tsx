import type { SiteDistance } from '@oneohm/api-contracts';
import { hasFloors, type InverterRow } from '@oneohm/domain';
import { ChoiceChips, Field, Input } from '@oneohm/mobile-ui';
import { StyleSheet, View } from 'react-native';
import { QUOTE } from '@/copy/quote';
import { CableLengths } from './cable-lengths';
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
  distance,
  siteLoading,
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
  /** The road distance from base, from the site's GPS. */
  readonly distance: SiteDistance | undefined;
  readonly siteLoading: boolean;
  /** Messages keyed by the request's fields (targetWp, floors, distanceKm…). */
  readonly errors?: Readonly<Record<string, string>>;
}) {
  const gps = distance?.distanceKm ?? null;
  const gpsHint = gps === null ? null : QUOTE.distanceGps(gps);
  const noGpsHint = distance?.missing === 'base' ? QUOTE.distanceNoBase : QUOTE.distanceHint;
  const distanceHint = form.distanceKm === null ? (gpsHint ?? noGpsHint) : QUOTE.distanceHint;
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
        siteLoading={siteLoading}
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
      {hasFloors(form.structure) ? (
        <Field label={QUOTE.floors} hint={QUOTE.floorsHint} error={errors.floors}>
          <Input
            value={form.floors}
            onChangeText={(floors) => patch({ floors })}
            keyboardType="number-pad"
            maxLength={2}
            invalid={Boolean(errors.floors)}
            mono
            accessibilityLabel={QUOTE.floors}
          />
        </Field>
      ) : null}
      <Field label={QUOTE.distance} hint={distanceHint} error={errors.distanceKm}>
        <Input
          value={form.distanceKm ?? String(gps ?? 0)}
          onChangeText={(distanceKm) => patch({ distanceKm })}
          keyboardType="number-pad"
          maxLength={4}
          invalid={Boolean(errors.distanceKm)}
          mono
          accessibilityLabel={QUOTE.distance}
        />
      </Field>
      <CableLengths form={form} patch={patch} errors={errors} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 18 },
});
