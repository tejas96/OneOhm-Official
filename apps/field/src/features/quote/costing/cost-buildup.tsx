import type { QuotationCosting } from '@oneohm/api-contracts';
import { Card, formatInr, Text } from '@oneohm/mobile-ui';
import { StyleSheet } from 'react-native';
import { QUOTE_COSTING } from '@/copy/quote-costing';
import { Sum } from '../sum';

const PARTS = [
  'materialPaise',
  'labourPaise',
  'equipmentPaise',
  'travelPaise',
  'servicesPaise',
] as const;

/** How the price was reached (PRD 3.9 D), only for people who may see cost and margin. */
export function CostBuildup({ costing }: { readonly costing: QuotationCosting }) {
  const copy = QUOTE_COSTING.buildup;
  const { build } = costing;
  if (!build) return null;
  return (
    <Card style={styles.card}>
      <Text variant="titleMd">{copy.title}</Text>
      <Text variant="bodySm" tone="secondary">
        {copy.modes[costing.pricingMode]}
      </Text>
      {PARTS.filter((part) => build[part] !== 0).map((part) => (
        <Sum key={part} label={copy.parts[part]} value={formatInr(build[part])} />
      ))}
      <Sum label={copy.direct} value={formatInr(build.directCostPaise)} strong />
      <Sum label={copy.overhead} value={formatInr(build.overheadPaise)} />
      <Sum label={copy.fullCost} value={formatInr(build.fullCostPaise)} strong />
      <Sum label={copy.netPrice} value={formatInr(build.netPricePaise)} />
      <Sum
        label={copy.margin(`${(build.marginBp / 100).toFixed(1)}%`)}
        value={formatInr(build.marginPaise)}
        strong
      />
    </Card>
  );
}

const styles = StyleSheet.create({ card: { gap: 8 } });
