import type { CostingDetailInput, QuotationCosting } from '@oneohm/api-contracts';
import { cleanedDetail } from '@oneohm/domain';
import { Card, Field, Input, Text } from '@oneohm/mobile-ui';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { QUOTE_COSTING } from '@/copy/quote-costing';
import { Disclosure } from '../disclosure';
import { DetailLabour } from './detail-labour';
import { DetailRuns } from './detail-runs';
import { DetailStructure } from './detail-structure';

/**
 * The detail behind a quick quote (PRD 3.9), closed until someone opens it. It shows what
 * the engine assumed; changing anything makes that part measured, and "Use defaults" hands
 * it back to the site type.
 */
export function CostingDetail({
  value,
  onChange,
  costing,
}: {
  readonly value: CostingDetailInput | null;
  readonly onChange: (value: CostingDetailInput | null) => void;
  readonly costing: QuotationCosting | undefined;
}) {
  const copy = QUOTE_COSTING;
  const [open, setOpen] = useState(false);
  const detail: CostingDetailInput = value ?? {};
  const set = (next: Partial<CostingDetailInput>) =>
    onChange(cleanedDetail<CostingDetailInput>({ ...detail, ...next }));
  const used = costing?.used;
  const parts = used ? { detail, used, rates: costing.rates, set } : null;
  return (
    <Disclosure
      label={copy.toggle}
      badge={value ? copy.measured : undefined}
      open={open}
      onToggle={() => setOpen((current) => !current)}
    >
      {parts ? (
        <Card style={styles.card}>
          <Text variant="bodySm" tone="secondary">
            {copy.intro}
          </Text>
          <Field label={copy.arrayLocation}>
            <Input
              value={detail.arrayLocation ?? ''}
              placeholder={copy.arrayPlaceholder}
              maxLength={120}
              accessibilityLabel={copy.arrayLocation}
              onChangeText={(arrayLocation) => set({ arrayLocation })}
            />
          </Field>
          <Field label={copy.inverterLocation}>
            <Input
              value={detail.inverterLocation ?? ''}
              placeholder={copy.inverterPlaceholder}
              maxLength={120}
              accessibilityLabel={copy.inverterLocation}
              onChangeText={(inverterLocation) => set({ inverterLocation })}
            />
          </Field>
          <DetailRuns {...parts} />
          <DetailStructure {...parts} />
          <DetailLabour {...parts} />
        </Card>
      ) : (
        <Text variant="bodySm" tone="tertiary">
          {copy.waiting}
        </Text>
      )}
    </Disclosure>
  );
}

const styles = StyleSheet.create({ card: { gap: 16 } });
