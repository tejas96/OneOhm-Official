import { FONT_ASSETS, ThemeProvider, useTheme } from '@oneohm/mobile-ui';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { queryClient } from '@/api/api';
import { ToastProvider } from '@/components/toast';
// Defines the duty route's background task: it must load with the app, before any screen.
import '@/features/duty/duty-background';
// Defines the site fence's background task, for the same reason.
import '@/features/site-fence/fence-task';
import { SessionProvider, useSession } from '@/session/session-provider';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(FONT_ASSETS);
  return (
    <GestureHandlerRootView style={styles.root}>
      <KeyboardProvider>
        <SafeAreaProvider>
          <ThemeProvider storageKey="oneohm.field.theme">
            <QueryClientProvider client={queryClient}>
              <SessionProvider>
                <ToastProvider>
                  {/* Text is measured with the real faces only: render once fonts are in. */}
                  {fontsLoaded || fontError !== null ? <RootNavigator /> : null}
                </ToastProvider>
              </SessionProvider>
            </QueryClientProvider>
          </ThemeProvider>
        </SafeAreaProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}

/** Routes follow the session; the splash stays up until the saved session is checked. */
function RootNavigator() {
  const { state } = useSession();
  const theme = useTheme();
  const settled = state.status !== 'restoring';
  useEffect(() => {
    if (settled) void SplashScreen.hideAsync();
  }, [settled]);
  // Nothing routes while the saved session is checked (the splash is up), so the link the
  // app opened with (a push alert, a reload of a task) is still the page shown after it;
  // routing at once sent everyone to sign-in and then to Today.
  if (!settled) return null;
  return (
    <>
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'fade',
          contentStyle: { backgroundColor: theme.colors.canvas },
        }}
      >
        <Stack.Protected guard={state.status === 'signedIn'}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        <Stack.Protected guard={state.status === 'signedOut'}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
        <Stack.Protected guard={state.status === 'unreachable'}>
          <Stack.Screen name="reconnect" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
