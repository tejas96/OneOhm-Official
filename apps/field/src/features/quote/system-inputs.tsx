import type { Product } from '@oneohm/api-contracts';
import {
  batteryWarnings,
  dcCapacityWp,
  type InverterRow,
  loadWarnings,
  type QuoteSystemType,
  type SubsidyCategory,
} from '@oneohm/domain';
import { ChoiceChips, Field, Input } from '@oneohm/mobile-ui';
import { StyleSheet, View } from 'react-native';
import { QUOTE } from '@/copy/quote';
import { QUOTE_SYSTEM } from '@/copy/quote-system';
import { BatteryField } from './battery-field';
import { InverterRows } from './inverter-rows';
import { PanelField } from './panel-field';
import { pickedSystem, type QuoteForm, sizeText } from './quote-form';
import { type QuoteSite, SIZE_CHOICES_KW } from './quote-options';
import { SystemWarningList } from './system-warning-list';

const CATEGORIES: readonly SubsidyCategory[] = ['individual', 'society', 'commercial'];
const SYSTEM_TYPES: readonly QuoteSystemType[] = ['on_grid', 'hybrid', 'off_grid'];

export interface QuoteCatalog {
  /** Everything on sale, for optional items and gifts. */
  readonly products: readonly Product[];
  readonly panels: readonly Product[];
  readonly inverters: readonly Product[];
  readonly batteries: readonly Product[];
}

/** Customer category, system type, size, panels, inverters and battery, each with what to check about it. */
export function SystemInputs({
  form,
  patch,
  catalog,
  inverterRows,
  panelId,
  site,
  siteLoading,
  errors,
}: {
  readonly form: QuoteForm;
  readonly patch: (patch: Partial<QuoteForm>) => void;
  readonly catalog: QuoteCatalog;
  /** The rows priced: the ones picked by hand, or Auto's. */
  readonly inverterRows: readonly InverterRow[];
  /** The panel priced. */
  readonly panelId: string | null;
  readonly site: QuoteSite | null;
  readonly siteLoading: boolean;
  readonly errors: Readonly<Record<string, string>>;
}) {
  const panel = catalog.panels.find((entry) => entry.id === panelId);
  const capacityWp = dcCapacityWp(sizeText(form.sizeKw), panel);
  const needsBattery = form.systemType !== 'on_grid';
  const copy = QUOTE_SYSTEM.type;
  return (
    <>
      <Field label={QUOTE_SYSTEM.category.label} hint={QUOTE_SYSTEM.category.hint}>
        <ChoiceChips
          kind="segmented"
          label={QUOTE_SYSTEM.category.label}
          choices={CATEGORIES.map((value) => ({
            value,
            label: QUOTE_SYSTEM.category.choices[value],
          }))}
          value={form.category}
          onChange={(category) => patch({ category })}
        />
      </Field>
      <Field label={copy.label} hint={copy.hint[form.systemType]}>
        <ChoiceChips
          kind="segmented"
          label={copy.label}
          choices={SYSTEM_TYPES.map((value) => ({ value, label: copy.choices[value] }))}
          value={form.systemType}
          onChange={(systemType) => patch({ systemType })}
        />
      </Field>
      {form.category === 'society' ? (
        <Field label={QUOTE.households} error={errors.households}>
          <Input
            value={form.households}
            onChangeText={(households) => patch({ households })}
            keyboardType="number-pad"
            maxLength={6}
            invalid={Boolean(errors.households)}
            mono
            accessibilityLabel={QUOTE.households}
          />
        </Field>
      ) : null}
      <Field label={QUOTE.size}>
        <ChoiceChips
          label={QUOTE.size}
          choices={SIZE_CHOICES_KW.map((kw) => ({ value: kw, label: QUOTE.sizeLabel(kw) }))}
          value={(SIZE_CHOICES_KW as readonly string[]).includes(form.sizeKw) ? form.sizeKw : null}
          onChange={(sizeKw) => patch({ sizeKw, panelCount: null })}
        />
      </Field>
      <Field label={QUOTE.sizeCustom} error={errors.targetWp}>
        <Input
          value={form.sizeKw}
          onChangeText={(sizeKw) => patch({ sizeKw, panelCount: null })}
          keyboardType="decimal-pad"
          maxLength={8}
          invalid={Boolean(errors.targetWp)}
          mono
          accessibilityLabel={QUOTE.sizeCustom}
        />
      </Field>
      <PanelField
        form={form}
        patch={patch}
        panels={catalog.panels}
        panel={panel}
        siteLoading={siteLoading}
        errors={errors}
      />
      <SystemWarningList warnings={loadWarnings(capacityWp, site?.sanctionedLoadW)} />
      <InverterRows
        rows={inverterRows}
        onChange={(inverters) => patch({ inverters })}
        auto={form.inverters === null}
        inverters={catalog.inverters}
        capacityWp={capacityWp}
        needsBattery={needsBattery}
        sitePhase={site?.phase ?? null}
        error={inverterError(errors)}
      />
      {needsBattery ? (
        <View style={styles.group}>
          <BatteryField
            productId={form.batteryProductId}
            quantity={form.batteryQuantity}
            onChange={(batteryProductId, batteryQuantity) =>
              patch({ batteryProductId, batteryQuantity })
            }
            batteries={catalog.batteries}
            error={errors.batteryProductId ?? errors.batteryQuantity}
          />
          <SystemWarningList
            warnings={batteryWarnings(
              inverterRows,
              catalog.inverters,
              pickedSystem(form, panelId, inverterRows),
            )}
          />
        </View>
      ) : null}
    </>
  );
}

/** The API names inverter problems by row (`inverters.1.productId`) or as a whole. */
const inverterError = (errors: Readonly<Record<string, string>>): string | undefined =>
  errors.inverters ??
  errors.inverterProductId ??
  Object.entries(errors).find(([key]) => key.startsWith('inverters.'))?.[1];

const styles = StyleSheet.create({ group: { gap: 8 } });
