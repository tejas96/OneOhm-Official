import { Text } from '@oneohm/mobile-ui';
import { StyleSheet, View } from 'react-native';

/** One line of arithmetic: what it is, and how much. */
export function Sum({
  label,
  value,
  strong = false,
}: {
  readonly label: string;
  readonly value: string;
  readonly strong?: boolean;
}) {
  const variant = strong ? 'titleMd' : 'bodySm';
  return (
    <View style={styles.row}>
      <Text variant={variant} tone={strong ? 'primary' : 'secondary'} style={styles.flex}>
        {label}
      </Text>
      <Text variant={variant}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'baseline', gap: 12 },
  flex: { flex: 1 },
});
