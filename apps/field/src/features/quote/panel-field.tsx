import type { Product } from '@oneohm/api-contracts';
import { dcCapacityWp, panelCountFor, panelLimits, panelWattageText } from '@oneohm/domain';
import { ChoiceChips, Field, formatKwp, SearchPicker, Text } from '@oneohm/mobile-ui';
import { QUOTE } from '@/copy/quote';
import { QUOTE_SYSTEM } from '@/copy/quote-system';
import { CountRow } from './count-row';
import { productOptions, SEARCH_WORDS } from './products';
import { countedPanels, type QuoteForm, sizeText, switchedPanel, usedPanel } from './quote-form';

/** DCR or not, which panel, and how many of it. */
export function PanelField({
  form,
  patch,
  panels,
  panel,
  siteLoading,
  errors,
}: {
  readonly form: QuoteForm;
  readonly patch: (patch: Partial<QuoteForm>) => void;
  readonly panels: readonly Product[];
  readonly panel: Product | undefined;
  /** The lead's size is on its way: a count now would start from nothing and replace it. */
  readonly siteLoading: boolean;
  readonly errors: Readonly<Record<string, string>>;
}) {
  const sameType = panels.filter((entry) => entry.dcr === panel?.dcr);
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
        value={panel ? (panel.dcr ? 'dcr' : 'nonDcr') : null}
        onChange={(kind) => patch(switchedPanel(form, panels, kind === 'dcr', panel))}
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
        disabled={siteLoading || !panel?.wattageWp}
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
