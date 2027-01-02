import type { QuotationPreview, QuotationTotals } from '@oneohm/api-contracts';
import { Card, describeError, formatInr, Text, useTheme } from '@oneohm/mobile-ui';
import { StyleSheet, View } from 'react-native';
import { SectionTitle } from '@/components/screen-header';
import { QUOTE } from '@/copy/quote';
import { Comparison, PriceStack } from './price-stack';
import { TotalSums } from './total-sums';

/** The price stack, approval note and DCR comparison, or why there is no price yet. */
export function QuotePreviewBlock({
  data,
  ready,
  fetching,
  error,
  dcr,
  onPanelKind,
  approved,
  problem,
}: {
  readonly data: QuotationPreview | undefined;
  readonly ready: boolean;
  readonly fetching: boolean;
  readonly error: unknown;
  readonly dcr: boolean;
  readonly onPanelKind: (dcr: boolean) => void;
  /** The saved quotation's discount is already approved: no approval note. */
  readonly approved: boolean;
  /** The first typed number that cannot be right; it says why there is no price. */
  readonly problem?: string | undefined;
}) {
  const theme = useTheme();
  if (!data || !ready) {
    return (
      <Card tone="sunken">
        <Text variant="bodySm" tone="secondary">
          {error ? describeError(error) : (problem ?? QUOTE.fillIn)}
        </Text>
      </Card>
    );
  }
  return (
    <>
      <PriceStack totals={data.totals} updating={fetching} />
      {error ? (
        <Text variant="bodySm" color={theme.status.overdue.fg}>
          {describeError(error)}
        </Text>
      ) : null}
      {data.discountNeedsApproval && !approved ? (
        <Text variant="bodySm" color={theme.status.atRisk.fg}>
          {QUOTE.needsApproval}
        </Text>
      ) : null}
      {data.comparison ? (
        <Comparison comparison={data.comparison} dcrSelected={dcr} onChoose={onPanelKind} />
      ) : null}
    </>
  );
}

type Line = QuotationPreview['lines'][number];

const signedInr = (paise: number) => (paise < 0 ? `− ${formatInr(-paise)}` : formatInr(paise));

const lineAmount = (line: Line) => {
  if (line.extra === 'gift') return line.addToPrice ? QUOTE.extras.included : QUOTE.extras.free;
  return signedInr(line.amountPaise);
};

/** "12 m × ₹90 · Estimated": how the amount was reached, before GST. */
const lineFacts = (line: Line) => {
  const quantity = `${Math.round(line.quantity * 100) / 100} ${line.unit}`;
  const priced =
    line.extra === 'gift' ? quantity : `${quantity} × ${signedInr(line.unitPricePaise)}`;
  if (line.basis === 'catalog') return priced;
  return `${priced} · ${line.basis === 'survey' ? QUOTE.measuredLine : QUOTE.estimated}`;
};

/** Every priced line before GST, then the sums up to the total; optional items apart. */
export function QuoteLines({
  lines,
  totals,
  showMargin,
}: {
  readonly lines: QuotationPreview['lines'];
  readonly totals: QuotationTotals;
  /** Cost and margin, only for people who approve discounts. */
  readonly showMargin: boolean;
}) {
  const included = lines.filter((line) => line.extra !== 'optional');
  const optional = lines.filter((line) => line.extra === 'optional');
  return (
    <View style={styles.lines}>
      <SectionTitle title={QUOTE.lines} count={included.length} />
      <LineList lines={included} />
      <TotalSums totals={totals} showMargin={showMargin} />
      {optional.length > 0 ? (
        <>
          <SectionTitle title={QUOTE.extras.optionalTitle} count={optional.length} />
          <Text variant="bodySm" tone="secondary">
            {QUOTE.extras.optionalNote}
          </Text>
          <LineList lines={optional} />
        </>
      ) : null}
    </View>
  );
}

function LineList({ lines }: { readonly lines: readonly Line[] }) {
  const theme = useTheme();
  return (
    <>
      {lines.map((line) => (
        <View
          key={line.key}
          style={[styles.line, { borderBottomColor: theme.colors.borderSubtle }]}
        >
          <View style={styles.flex}>
            <Text variant="bodySm" numberOfLines={2}>
              {line.description}
            </Text>
            {line.reason ? (
              <Text variant="bodySm" tone="secondary" numberOfLines={2}>
                {line.reason}
              </Text>
            ) : null}
            <Text variant="mono" tone="tertiary">
              {lineFacts(line)}
            </Text>
          </View>
          <Text variant="bodySm">{lineAmount(line)}</Text>
        </View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  lines: { gap: 4 },
  line: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
