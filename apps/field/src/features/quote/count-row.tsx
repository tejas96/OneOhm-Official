import { Text } from '@oneohm/mobile-ui';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { CountStepper } from '@/components/count-stepper';

/** "Number of panels   [− 6 +]": the words on the left, the count under the right thumb. */
export function CountRow({
  title,
  ...stepper
}: { readonly title: string } & ComponentProps<typeof CountStepper>) {
  return (
    <View style={styles.row}>
      <Text variant="bodySm" tone="secondary" style={styles.title}>
        {title}
      </Text>
      <CountStepper {...stepper} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { flex: 1 },
});
