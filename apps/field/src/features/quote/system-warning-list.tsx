import type { SystemWarning } from '@oneohm/domain';
import { Text, useTheme } from '@oneohm/mobile-ui';
import { CircleAlert } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { QUOTE_SYSTEM } from '@/copy/quote-system';
import { productName } from './products';

/** A warning in words, the same under its field and in the pop-up before saving. */
function warningText(warning: SystemWarning): string {
  const copy = QUOTE_SYSTEM.warnings;
  switch (warning.kind) {
    case 'overLoad':
      return copy.overLoad(warning.capacityWp / 1000, warning.loadW / 1000);
    case 'phaseMismatch':
      return copy.phaseMismatch(
        productName(warning.product),
        QUOTE_SYSTEM.phase[warning.inverter],
        QUOTE_SYSTEM.phase[warning.site],
      );
    case 'batteryTwice':
      return copy.batteryTwice(productName(warning.product));
    default:
      return copy[warning.kind];
  }
}

/** What to check about the system. It never blocks: sales may have a reason. */
export function SystemWarningList({ warnings }: { readonly warnings: readonly SystemWarning[] }) {
  const tone = useTheme().status.atRisk;
  return warnings.map((warning) => (
    <View key={warningText(warning)} style={[styles.row, { backgroundColor: tone.tint }]}>
      <CircleAlert size={16} color={tone.fg} style={styles.icon} />
      <Text variant="bodySm" color={tone.fg} style={styles.flex}>
        {warningText(warning)}
      </Text>
    </View>
  ));
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 8,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  icon: { marginTop: 2 },
  flex: { flex: 1 },
});
