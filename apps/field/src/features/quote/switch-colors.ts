import type { useTheme } from '@oneohm/mobile-ui';
import { Platform } from 'react-native';

/** A switch in the app's own colours; the browser names the knob's colour differently. */
export const switchColors = (colors: ReturnType<typeof useTheme>['colors']) => ({
  trackColor: { true: colors.accent, false: colors.borderStrong },
  thumbColor: colors.surfaceRaised,
  ...(Platform.OS === 'web' ? { activeThumbColor: colors.surfaceRaised } : {}),
});
