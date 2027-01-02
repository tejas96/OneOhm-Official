import type { Product } from '@oneohm/api-contracts';
import {
  batteryWarnings,
  dcCapacityWp,
  type InverterRow,
  loadWarnings,
  panelCountFor,
  panelLimits,
  panelWattageText,
  type QuoteSystemType,
} from '@oneohm/domain';
import { ChoiceChips, Field, formatKwp, Input, SearchPicker, Text } from '@oneohm/mobile-ui';
import { StyleSheet, View } from 'react-native';
import { QUOTE } from '@/copy/quote';
import { QUOTE_SYSTEM } from '@/copy/quote-system';
import { BatteryField } from './battery-field';
import { CountRow } from './count-row';
import { InverterRows } from './inverter-rows';
import { productOptions, SEARCH_WORDS } from './products';
import { countedPanels, pickedSystem, type QuoteForm, sizeText, usedPanel } from './quote-form';
import { type QuoteSite, SIZE_CHOICES_KW } from './quote-options';
import { SystemWarningList } from './system-warning-list';

const SYSTEM_TYPES: readonly QuoteSystemType[] = ['on_grid', 'hybrid', 'off_grid'];

export interface QuoteCatalog {
  readonly panels: readonly Product[];
  readonly inverters: readonly Product[];
  readonly batteries: readonly Product[];
}

/** System type, size, panels, inverters and battery, each with what to check about it. */
export function SystemInputs({
  form,
  patch,
  catalog,
  inverterRows,
  panelId,
  site,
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
  readonly errors: Readonly<Record<string, string>>;
}) {
  const panel = catalog.panels.find((entry) => entry.id === panelId);
  const capacityWp = dcCapacityWp(sizeText(form.sizeKw), panel);
  const needsBattery = form.systemType !== 'on_grid';
  const copy = QUOTE_SYSTEM.type;
  return (
    <>
      <Field label={copy.label} hint={copy.hint[form.systemType]}>
        <ChoiceChips
          kind="segmented"
          label={copy.label}
          choices={SYSTEM_TYPES.map((value) => ({ value, label: copy.choices[value] }))}
          value={form.systemType}
          onChange={(systemType) => patch({ systemType })}
        />
      </Field>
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
      <PanelField form={form} patch={patch} panels={catalog.panels} panel={panel} errors={errors} />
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

/** DCR or not, which panel, and how many of it. */
function PanelField({
  form,
  patch,
  panels,
  panel,
  errors,
}: {
  readonly form: QuoteForm;
  readonly patch: (patch: Partial<QuoteForm>) => void;
  readonly panels: readonly Product[];
  readonly panel: Product | undefined;
  readonly errors: Readonly<Record<string, string>>;
}) {
  const sameType = panels.filter((entry) => entry.dcr === form.dcr);
  const size = sizeText(form.sizeKw);
  const capacityWp = dcCapacityWp(size, panel);
  return (
    <Field label={QUOTE.panels} error={errors.panelProductId}>
      <ChoiceChips
        kind="segmented"
        label={QUOTE.panels}
        choices={[
          { value: 'dcr', label: QUOTE.dcr },
          { value: 'nonDcr', label: QUOTE.nonDcr },
        ]}
        value={form.dcr ? 'dcr' : 'nonDcr'}
        onChange={(value) => {
          const dcr = value === 'dcr';
          const first = panels.find((entry) => entry.dcr === dcr);
          patch({ dcr, panelId: null, ...usedPanel(form, first) });
        }}
      />
      {sameType.length > 1 ? (
        <SearchPicker
          label={QUOTE.panels}
          value={panel?.id ?? null}
          options={productOptions(sameType, (entry) => panelWattageText(entry) || undefined)}
          onChange={(panelId) =>
            patch({
              panelId,
              ...usedPanel(
                form,
                panels.find((entry) => entry.id === panelId),
              ),
            })
          }
          words={SEARCH_WORDS}
        />
      ) : null}
      <CountRow
        {...panelLimits(panel)}
        title={QUOTE_SYSTEM.panelCount}
        label={QUOTE_SYSTEM.panelCount}
        disabled={!panel?.wattageWp}
        value={panelCountFor(size, panel)}
        onChange={(count) => patch(countedPanels(count, panel))}
      />
      {panel?.wattageWp ? (
        <Text variant="bodySm" tone="tertiary">
          {QUOTE_SYSTEM.panelFacts(
            panelWattageText(panel),
            panel.dcr ? QUOTE_SYSTEM.dcr : QUOTE_SYSTEM.nonDcr,
            capacityWp > 0 ? formatKwp(capacityWp) : null,
          )}
        </Text>
      ) : null}
    </Field>
  );
}

const styles = StyleSheet.create({ group: { gap: 8 } });
