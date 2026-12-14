import { RADIUS } from '@oneohm/design-system/tokens';
import { type ComponentRef, useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTheme } from '../theme/theme';
import { PressableScale } from './pressable-scale';
import { Text } from './text';

export interface Choice<T extends string> {
  readonly value: T;
  readonly label: string;
}

export interface ChoiceChipsProps<T extends string> {
  readonly choices: readonly Choice<T>[];
  readonly value: T | null;
  readonly onChange: (value: T) => void;
  readonly label: string;
  /**
   * Segmented: equal-width tabs in one track. Chips: a scrollable row. Wrap: chips on as
   * many lines as they need, so long labels are never hidden off the edge.
   */
  readonly kind?: 'chips' | 'segmented' | 'wrap';
}

/** Pick one of a few options: a segmented track or a row of chips. */
export function ChoiceChips<T extends string>({
  choices,
  value,
  onChange,
  label,
  kind = 'chips',
}: ChoiceChipsProps<T>) {
  const theme = useTheme();
  const { colors } = theme;
  const seen = useSeenChoice(value);
  const items = choices.map((choice) => {
    const selected = choice.value === value;
    const segmented = kind === 'segmented';
    return (
      <PressableScale
        key={choice.value}
        accessibilityRole={segmented ? 'tab' : 'radio'}
        accessibilityState={{ selected, checked: selected }}
        accessibilityLabel={choice.label}
        onPress={() => onChange(choice.value)}
        onLayout={(event) => seen.place(choice.value, event.nativeEvent.layout)}
        style={chipStyle(colors, segmented, selected)}
      >
        <Text variant="label" color={labelColor(colors, segmented, selected)} numberOfLines={1}>
          {choice.label}
        </Text>
      </PressableScale>
    );
  });
  if (kind === 'segmented') {
    return (
      <View
        accessibilityRole="tablist"
        accessibilityLabel={label}
        style={[styles.track, { backgroundColor: colors.surfaceSunken }]}
      >
        {items}
      </View>
    );
  }
  if (kind === 'wrap') {
    return (
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.wrap}>
        {items}
      </View>
    );
  }
  return (
    <ScrollView
      ref={seen.scroller}
      horizontal
      showsHorizontalScrollIndicator={false}
      scrollEventThrottle={32}
      onScroll={(event) => seen.scrolled(event.nativeEvent.contentOffset.x)}
      onLayout={(event) => seen.sized(event.nativeEvent.layout.width)}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      contentContainerStyle={styles.row}
    >
      {items}
    </ScrollView>
  );
}

/**
 * Keeps the chosen chip of a scrolling row in view (QA F7): a "Last day" picked further
 * along, or kept from before, never sits off screen with no chip looking chosen.
 */
function useSeenChoice(value: string | null) {
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const spots = useRef(new Map<string, { x: number; width: number }>());
  const view = useRef({ x: 0, width: 0 });
  const show = (spot: { x: number; width: number } | undefined, animated: boolean) => {
    const { x, width } = view.current;
    if (!spot || width === 0) return;
    if (spot.x >= x && spot.x + spot.width <= x + width) return;
    scroller.current?.scrollTo({ x: Math.max(0, spot.x - 16), animated });
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the choice changes.
  useEffect(() => {
    if (value !== null) show(spots.current.get(value), true);
  }, [value]);
  return {
    scroller,
    place(key: string, layout: { x: number; width: number }) {
      spots.current.set(key, { x: layout.x, width: layout.width });
      if (key === value) show(spots.current.get(key), false);
    },
    sized(width: number) {
      view.current = { ...view.current, width };
      if (value !== null) show(spots.current.get(value), false);
    },
    scrolled(x: number) {
      view.current = { ...view.current, x };
    },
  };
}

type Colors = ReturnType<typeof useTheme>['colors'];

function labelColor(colors: Colors, segmented: boolean, selected: boolean): string {
  if (segmented) return selected ? colors.textPrimary : colors.textSecondary;
  return selected ? colors.canvas : colors.textPrimary;
}

function chipStyle(colors: Colors, segmented: boolean, selected: boolean) {
  if (segmented) {
    return [
      styles.segment,
      { backgroundColor: selected ? colors.surfaceRaised : 'transparent' },
      selected ? styles.segmentLift : null,
    ];
  }
  return [
    styles.chip,
    {
      backgroundColor: selected ? colors.textPrimary : colors.surfaceRaised,
      borderColor: selected ? colors.textPrimary : colors.borderStrong,
    },
  ];
}

const styles = StyleSheet.create({
  row: { gap: 8, paddingVertical: 2 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 2 },
  chip: {
    borderWidth: 1,
    borderRadius: RADIUS.full,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  track: { flexDirection: 'row', borderRadius: RADIUS.md, padding: 3, gap: 3 },
  segment: {
    flex: 1,
    alignItems: 'center',
    borderRadius: RADIUS.sm,
    paddingVertical: 9,
  },
  segmentLift: {
    shadowColor: '#14171A',
    shadowOpacity: 0.08,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
});
