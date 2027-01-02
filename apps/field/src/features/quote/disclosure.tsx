import { PressableScale, StatusPill, Text, useTheme } from '@oneohm/mobile-ui';
import { ChevronDown, ChevronRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

/** A line that opens more fields under it, closed until someone needs them. */
export function Disclosure({
  label,
  badge,
  open,
  onToggle,
  children,
}: {
  readonly label: string;
  readonly badge?: string | undefined;
  readonly open: boolean;
  readonly onToggle: () => void;
  readonly children: ReactNode;
}) {
  const { colors } = useTheme();
  const Arrow = open ? ChevronDown : ChevronRight;
  return (
    <View style={styles.root}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        style={styles.toggle}
      >
        <Arrow size={18} color={colors.accent} />
        <Text variant="bodySm" tone="accent" style={styles.flex}>
          {label}
        </Text>
        {badge ? <StatusPill tone="done" label={badge} size="sm" /> : null}
      </PressableScale>
      {open ? children : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 12 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  flex: { flex: 1 },
});
