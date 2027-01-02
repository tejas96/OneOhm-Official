import type { CostingDetailInput } from '@oneohm/api-contracts';
import { QUANTITY_PER } from '@oneohm/domain';
import { ChoiceChips, Field, Text, useTheme } from '@oneohm/mobile-ui';
import { StyleSheet, Switch, View } from 'react-native';
import { QUOTE_COSTING } from '@/copy/quote-costing';
import { switchColors } from '../switch-colors';
import { DetailBlock, type DetailPartProps } from './detail-block';
import { firstRate, ListEditor, Pair, RatePicker } from './list-editor';
import { NumberBox } from './number-box';

type Structure = NonNullable<CostingDetailInput['structure']>;
type Part = NonNullable<Structure['parts']>[number];

/**
 * The structure as it will be built (PRD 3.9 C): height, panels in a row and its parts. A
 * structure with no parts stays priced per kW from its benchmark.
 */
export function DetailStructure({ detail, used, rates, set }: DetailPartProps) {
  const copy = QUOTE_COSTING.structure;
  const { colors } = useTheme();
  const base = used.structure;
  const current = {
    heightM: detail.structure?.heightM ?? base.heightM,
    panelsPerRow: detail.structure?.panelsPerRow ?? base.panelsPerRow,
    parts: detail.structure?.parts ?? base.parts,
  };
  const change = (next: Partial<Structure>) => set({ structure: { ...current, ...next } });
  return (
    <DetailBlock
      title={copy.title}
      hint={base.perKw ? copy.perKw : copy.hint(base.rows, base.panelsPerRow)}
      changed={detail.structure !== undefined}
      onReset={() => set({ structure: undefined })}
    >
      <Pair>
        <NumberBox
          label={copy.height}
          value={current.heightM}
          onChange={(heightM) => change({ heightM: heightM ?? 0 })}
        />
        <NumberBox
          label={copy.panelsPerRow}
          value={current.panelsPerRow}
          onChange={(value) => change({ panelsPerRow: Math.max(1, Math.round(value ?? 1)) })}
        />
      </Pair>
      <ListEditor<Part>
        title={copy.part}
        items={current.parts}
        onChange={(parts) => change({ parts })}
        blank={() => ({ rate: firstRate(rates, 'structure'), per: 'panel', qty: 1 })}
        max={30}
        addLabel={copy.add}
        emptyLabel={copy.none}
      >
        {(part, update) => (
          <>
            <RatePicker
              rates={rates}
              kinds={['structure', 'labour', 'other']}
              value={part.rate}
              onChange={(rate) => update({ ...part, rate })}
              label={copy.part}
            />
            <Field label={copy.per}>
              <ChoiceChips
                label={copy.per}
                choices={QUANTITY_PER.map((value) => ({ value, label: copy.perOptions[value] }))}
                value={part.per}
                onChange={(per) => update({ ...part, per })}
              />
            </Field>
            <NumberBox
              label={copy.quantity}
              value={part.qty}
              onChange={(qty) => update({ ...part, qty: qty ?? 0 })}
            />
            <View style={styles.row}>
              <Text variant="bodySm" style={styles.flex}>
                {copy.perHeight}
              </Text>
              <Switch
                accessibilityLabel={copy.perHeight}
                value={part.perHeightM ?? false}
                onValueChange={(perHeightM) => update({ ...part, perHeightM })}
                {...switchColors(colors)}
              />
            </View>
          </>
        )}
      </ListEditor>
    </DetailBlock>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
});
