import { formatInr, Text, useTheme } from '@oneohm/mobile-ui';
import { Platform, StyleSheet, Switch, View } from 'react-native';
import { QUOTE_SYSTEM } from '@/copy/quote-system';
import { useCan } from '@/session/session-provider';

/**
 * Who pays for a gift: on, its cost goes into the total price and the customer sees only
 * "Included"; off, it is free and comes out of our margin.
 */
export function GiftSwitch({
  on,
  onChange,
  costPaise,
}: {
  readonly on: boolean;
  readonly onChange: (on: boolean) => void;
  /** What the gift costs us; 0 when not known yet. */
  readonly costPaise: number;
}) {
  const { colors } = useTheme();
  const seesCost = useCan('quotations.approve_discount');
  const copy = QUOTE_SYSTEM.gift;
  const amount = seesCost && costPaise > 0 ? formatInr(costPaise) : null;
  const words = on ? copy.on : copy.off;
  const withAmount = on ? copy.onAmount : copy.offAmount;
  return (
    <View style={styles.row}>
      <View style={styles.flex}>
        <Text variant="bodySm">{copy.addToPrice}</Text>
        <Text variant="bodySm" tone="secondary">
          {amount ? withAmount(amount) : words}
        </Text>
      </View>
      <Switch
        accessibilityLabel={copy.addToPrice}
        value={on}
        onValueChange={onChange}
        trackColor={{ true: colors.accent, false: colors.borderStrong }}
        thumbColor={colors.surfaceRaised}
        {...(Platform.OS === 'web' ? { activeThumbColor: colors.surfaceRaised } : {})}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1, gap: 2 },
});
