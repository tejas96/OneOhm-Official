import { startStructure } from '@oneohm/domain';
import { fieldErrorsOf, Screen, Text } from '@oneohm/mobile-ui';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { QUOTE } from '@/copy/quote';
import { useCan } from '@/session/session-provider';
import { CostBuildup } from './costing/cost-buildup';
import { CostingDetail } from './costing/costing-detail';
import { DiscountField } from './discount-field';
import { ExtrasBlock } from './extras-block';
import { quoteFormChecks } from './quote-checks';
import { QuoteFooter } from './quote-footer';
import { EMPTY_QUOTE, type QuoteForm, switchedPanel, withSite } from './quote-form';
import { QuoteInputs } from './quote-inputs';
import { QuoteLines, QuotePreviewBlock } from './quote-preview';
import { SavedQuoteCard } from './saved-quote-card';
import { SiteCard } from './site-card';
import { SiteSheet } from './site-sheet';
import { useQuotePreview } from './use-quote-input';
import { useQuoteSite } from './use-quote-site';
import { toQuotationInput, useSaveQuote } from './use-save-quote';
import { useStructureKinds } from './use-structure-kinds';

/**
 * Live price → subsidy → what the customer pays, from the same engine the office uses;
 * then save it as a quotation, open or share the PDF, and send it (PRD 4.5).
 */
export function QuoteScreen() {
  const params = useLocalSearchParams<{ leadId?: string }>();
  const { site, setSite, distance, loading } = useQuoteSite(params.leadId);
  const [picking, setPicking] = useState(false);
  const [form, setForm] = useState<QuoteForm>(EMPTY_QUOTE);
  const patch = (next: Partial<QuoteForm>) => setForm((current) => ({ ...current, ...next }));

  // The site whose distance and measurements are on the form.
  const lastSite = useRef<string | null>(null);
  useEffect(() => {
    if (!site) return;
    const moved = lastSite.current !== null && lastSite.current !== site.propertyId;
    lastSite.current = site.propertyId;
    setForm((current) => withSite(current, site, moved));
  }, [site]);

  // An archived structure cannot go on a new quote: start from one on offer.
  const kinds = useStructureKinds().data;
  useEffect(() => {
    if (!kinds) return;
    setForm((current) => {
      const structure = startStructure(kinds, current.structure);
      return structure === current.structure ? current : { ...current, structure };
    });
  }, [kinds]);

  const filled = { ...form, distanceKm: form.distanceKm ?? String(distance?.distanceKm ?? 0) };
  const { catalog, inverterRows, panelId, warnings, input, ready, preview } = useQuotePreview(
    site,
    filled,
    loading,
  );
  const panel = catalog.panels.find((entry) => entry.id === panelId);
  const saveInput = toQuotationInput(input);
  const quote = useSaveQuote(saveInput);
  const priced = ready && preview.data !== undefined && !preview.error;
  const canCreate = useCan('quotations.create');
  const showMargin = useCan('quotations.approve_discount');
  // The server's messages land under the matching inputs; the footer keeps the sentence.
  const checks = quoteFormChecks(form);
  const errors: Readonly<Record<string, string>> = {
    ...fieldErrorsOf(preview.error),
    ...fieldErrorsOf(quote.save.error ?? quote.send.error),
    ...checks,
  };

  return (
    <Screen
      footer={
        canCreate && priced ? (
          <QuoteFooter input={saveInput} quote={quote} warnings={warnings} />
        ) : undefined
      }
    >
      <View style={styles.header}>
        <Text variant="displayLg">{QUOTE.title}</Text>
        <Text variant="bodySm" tone="secondary">
          {QUOTE.description}
        </Text>
      </View>
      <SiteCard site={site} onPress={() => setPicking(true)} />
      <SavedQuoteCard quote={quote} />
      <QuotePreviewBlock
        data={preview.data}
        ready={ready}
        fetching={preview.isFetching}
        error={preview.error}
        dcr={panel?.dcr !== false}
        onPanelKind={(dcr) => patch(switchedPanel(form, catalog.panels, dcr, panel))}
        approved={quote.approved}
        problem={Object.values(checks)[0]}
      />
      <QuoteInputs
        form={form}
        patch={patch}
        catalog={catalog}
        inverterRows={inverterRows}
        panelId={panelId}
        site={site}
        distance={distance}
        siteLoading={loading}
        errors={errors}
      />
      <CostingDetail
        value={form.costing}
        onChange={(costing) => patch({ costing })}
        costing={preview.data?.costing}
      />
      <ExtrasBlock
        extras={form.extras}
        onChange={(extras) => patch({ extras })}
        products={catalog.products}
        error={errors.extras}
      />
      <DiscountField
        value={form.discount}
        onChange={(discount) => patch({ discount })}
        totals={preview.data?.totals}
        error={errors.discountPaise}
      />
      {preview.data && ready ? (
        <QuoteLines
          lines={preview.data.lines}
          totals={preview.data.totals}
          showMargin={showMargin}
        />
      ) : null}
      {showMargin && ready && preview.data?.costing ? (
        <CostBuildup costing={preview.data.costing} />
      ) : null}
      <SiteSheet open={picking} onClose={() => setPicking(false)} onPick={setSite} />
    </Screen>
  );
}

const styles = StyleSheet.create({ header: { gap: 4, paddingTop: 8 } });
