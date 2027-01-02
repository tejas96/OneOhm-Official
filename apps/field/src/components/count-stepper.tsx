import { RADIUS } from '@oneohm/design-system/tokens';
import { fontFaceFor, PressableScale, useTheme } from '@oneohm/mobile-ui';
import { Minus, Plus } from 'lucide-react-native';
import { type ReactNode, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { QUOTE_SYSTEM } from '@/copy/quote-system';

/**
 * A count with − and + that can also be typed. Only whole numbers from `min` to `max` are
 * passed on; a box left empty or out of range goes back to the last good count.
 */
export function CountStepper({
  value,
  onChange,
  label,
  min = 1,
  max,
  disabled = false,
}: {
  /** Null while there is nothing to count yet. */
  readonly value: number | null;
  readonly onChange: (value: number) => void;
  /** What is counted, for people who use a screen reader: "Number of panels". */
  readonly label: string;
  readonly min?: number;
  readonly max: number;
  readonly disabled?: boolean;
}) {
  const theme = useTheme();
  const { colors } = theme;
  // Half-typed text, shown only while the count is still the one it was typed for.
  const [typed, setTyped] = useState<{ text: string; count: number | null } | null>(null);
  const allowed = (next: number) => Number.isInteger(next) && next >= min && next <= max;
  const current = typed?.count === value ? typed : null;
  const refused = current !== null && current.text !== '' && !allowed(Number(current.text));
  const step = (by: number) => {
    setTyped(null);
    // From an empty box, + starts at the fewest.
    onChange(value === null ? min : Math.min(max, Math.max(min, value + by)));
  };
  const type = (raw: string) => {
    const text = raw.replace(/\D/g, '').slice(0, String(max).length);
    const good = text !== '' && allowed(Number(text));
    setTyped({ text, count: good ? Number(text) : value });
    if (good) onChange(Number(text));
  };
  return (
    <View
      style={[
        styles.box,
        {
          backgroundColor: colors.surfaceRaised,
          borderColor: refused ? theme.status.overdue.solid : colors.borderStrong,
        },
      ]}
    >
      <StepButton
        label={QUOTE_SYSTEM.stepper.less(label)}
        disabled={disabled || value === null || value <= min}
        onPress={() => step(-1)}
      >
        <Minus size={18} color={colors.textPrimary} />
      </StepButton>
      <TextInput
        accessibilityLabel={label}
        value={current ? current.text : String(value ?? '')}
        placeholder="–"
        placeholderTextColor={colors.textTertiary}
        selectionColor={colors.accent}
        editable={!disabled}
        keyboardType="number-pad"
        selectTextOnFocus
        onChangeText={type}
        onBlur={() => setTyped(null)}
        style={[
          styles.input,
          {
            color: refused ? theme.status.overdue.fg : colors.textPrimary,
            fontFamily: fontFaceFor('mono', 400),
          },
        ]}
      />
      <StepButton
        label={QUOTE_SYSTEM.stepper.more(label)}
        disabled={disabled || (value !== null && value >= max)}
        onPress={() => step(1)}
      >
        <Plus size={18} color={colors.textPrimary} />
      </StepButton>
    </View>
  );
}

function StepButton({
  label,
  disabled,
  onPress,
  children,
}: {
  readonly label: string;
  readonly disabled: boolean;
  readonly onPress: () => void;
  readonly children: ReactNode;
}) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, disabled ? styles.off : null]}
    >
      {children}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADIUS.md,
    minHeight: 48,
  },
  button: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.35 },
  input: {
    width: 52,
    textAlign: 'center',
    fontSize: 16,
    paddingVertical: 10,
    paddingHorizontal: 0,
    outlineStyle: 'none',
  } as never,
});
