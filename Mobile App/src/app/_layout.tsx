import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import * as Notifications from 'expo-notifications';
import { Stack } from 'expo-router';
import { useRouter } from '@/ui/nav';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { AnimatedSplash } from '@/features/AnimatedSplash';
import { persister, queryClient, SAVED_FOR } from '@/data/query-client';
import { SessionProvider, useSession } from '@/data/session';
import { SystemZone, ThemeProvider, useTheme } from '@/ui/theme';
import { ToastProvider } from '@/ui/Toast';

export { ErrorBoundary } from '@/features/ErrorScreen';

void SplashScreen.preventAutoHideAsync();
// The animated splash starts from the same picture, so the still one can disappear at once
SplashScreen.setOptions({ duration: 0, fade: false });

// Saved answers are only useful to the version of the app that wrote them
const persistOptions = {
  persister,
  maxAge: SAVED_FOR,
  buster: '1',
  dehydrateOptions: {
    shouldDehydrateQuery: (query: { state: { status: string }; queryKey: readonly unknown[] }) =>
      query.state.status === 'success' && ['scans', 'scan', 'routine'].includes(String(query.queryKey[0])),
  },
};

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardProvider>
        <ThemeProvider>
          <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
            <SessionProvider>
              <ToastProvider>
                <Screens />
              </ToastProvider>
            </SessionProvider>
          </PersistQueryClientProvider>
        </ThemeProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}

function Screens() {
  const { status, user } = useSession();
  const { colors, ready } = useTheme();
  const started = ready && status !== 'loading';
  const signedIn = status === 'signed-in';

  // The splash waits only for the saved theme and login, never for the network
  useEffect(() => {
    if (started) SplashScreen.hide();
  }, [started]);

  if (!started) return null;
  return (
    <>
      <StatusBar style={colors.dark ? 'light' : 'dark'} />
      {signedIn ? <OpenFromReminder /> : null}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="scan" options={{ animation: 'slide_from_bottom', contentStyle: { backgroundColor: '#070d17' } }} />
          <Stack.Screen name="result/[id]" />
          <Stack.Screen name="report/[id]" />
          <Stack.Screen name="chat" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="edit-profile" />
          <Stack.Screen name="saved-scans" />
          <Stack.Screen name="reminders" />
          <Stack.Screen name="feedback" />
          <Stack.Screen name="privacy" />
          <Stack.Screen name="delete-account" />
          <Stack.Protected guard={Boolean(user?.is_admin)}>
            <Stack.Screen name="admin" />
          </Stack.Protected>
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="(auth)" options={{ animation: 'fade' }} />
        </Stack.Protected>
      </Stack>
      {/* Android's still splash follows the phone's setting, so the animation starts from the same colours */}
      <SystemZone>
        <AnimatedSplash />
      </SystemZone>
    </>
  );
}

function OpenFromReminder() {
  const router = useRouter();
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (response?.notification.request.content.data?.url === '/routine') {
      Notifications.clearLastNotificationResponse();
      router.navigate('/routine');
    }
  }, [response, router]);
  return null;
}
