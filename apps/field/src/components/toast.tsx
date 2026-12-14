import { DARK_STATUS, LIGHT_STATUS } from '@oneohm/design-system/tokens';
import {
  canShowIllustrations,
  Illustration,
  type IllustrationName,
  Text,
  useReducedMotion,
  useTheme,
} from '@oneohm/mobile-ui';
import * as Haptics from 'expo-haptics';
import { CircleAlert, CircleCheck } from 'lucide-react-native';
import { createContext, type ReactNode, use, useCallback, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export interface ToastOptions {
  /** A small illustration in place of the tick, for moments worth marking. */
  readonly illustration?: IllustrationName;
  /** Makes the toast tappable (a path onward) and keeps it up a little longer. */
  readonly onPress?: () => void;
  /** A refusal or failure: a warning mark and buzz in place of the green tick. */
  readonly tone?: 'error';
}

type ShowToast = (message: string, options?: ToastOptions) => void;

const ToastContext = createContext<ShowToast>(() => undefined);

/** A short confirmation at the top of the screen, with a success tap on the phone. */
export function ToastProvider({ children }: { readonly children: ReactNode }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState<string | null>(null);
  const [illustration, setIllustration] = useState<IllustrationName | null>(null);
  const [onPress, setOnPress] = useState<(() => void) | null>(null);
  const [failed, setFailed] = useState(false);
  const shown = useRef(new Animated.Value(0)).current;
  const reduced = useReducedMotion();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback(
    (next: string, options?: ToastOptions) => {
      setMessage(next);
      setIllustration(options?.illustration ?? null);
      setOnPress(options?.onPress ? () => options.onPress : null);
      const error = options?.tone === 'error';
      setFailed(error);
      if (Platform.OS !== 'web')
        void Haptics.notificationAsync(
          error
            ? Haptics.NotificationFeedbackType.Warning
            : Haptics.NotificationFeedbackType.Success,
        );
      if (timer.current) clearTimeout(timer.current);
      // Reduced motion: the toast simply appears and disappears.
      if (reduced) shown.setValue(1);
      else
        Animated.spring(shown, {
          toValue: 1,
          useNativeDriver: Platform.OS !== 'web',
          stiffness: 380,
          damping: 32,
        }).start();
      timer.current = setTimeout(
        () => {
          Animated.timing(shown, {
            toValue: 0,
            duration: reduced ? 0 : 180,
            useNativeDriver: Platform.OS !== 'web',
          }).start(() => setMessage(null));
        },
        options?.onPress ? 6000 : 2400,
      );
    },
    [shown, reduced],
  );

  return (
    <ToastContext value={show}>
      {children}
      {message ? (
        <Animated.View
          pointerEvents={onPress ? 'box-none' : 'none'}
          accessibilityLiveRegion="polite"
          style={[
            styles.wrap,
            {
              top: insets.top + 8,
              opacity: shown,
              transform: [
                { translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) },
              ],
            },
          ]}
        >
          <Pressable
            accessibilityRole={onPress ? 'button' : undefined}
            disabled={!onPress}
            onPress={onPress ?? undefined}
            style={[styles.toast, { backgroundColor: theme.colors.textPrimary }]}
          >
            <ToastMark illustration={illustration} failed={failed} />
            <Text variant="bodySm" color={theme.colors.canvas} style={styles.message}>
              {message}
            </Text>
          </Pressable>
        </Animated.View>
      ) : null}
    </ToastContext>
  );
}

/** The mark before the message: a small illustration, a warning for a failure, else a tick. */
function ToastMark({
  illustration,
  failed,
}: {
  readonly illustration: IllustrationName | null;
  readonly failed: boolean;
}) {
  const theme = useTheme();
  // The toast is inverted (dark on a light theme), so are its colours.
  const inverted = theme.scheme === 'dark' ? 'light' : 'dark';
  if (illustration && canShowIllustrations())
    return <Illustration name={illustration} size={28} scheme={inverted} style={styles.art} />;
  if (failed)
    return (
      <CircleAlert
        size={18}
        color={(inverted === 'light' ? LIGHT_STATUS : DARK_STATUS).overdue.fg}
      />
    );
  return <CircleCheck size={18} color={theme.colors.energy} />;
}

export function useToast(): ShowToast {
  return use(ToastContext);
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  art: { marginVertical: -4, marginLeft: -6 },
  // A long refusal wraps inside the pill instead of running past the screen edge.
  message: { flexShrink: 1 },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 4,
  },
});
