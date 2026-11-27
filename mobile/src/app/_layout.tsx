import { Fraunces_400Regular_Italic, Fraunces_600SemiBold } from '@expo-google-fonts/fraunces';
import { Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold } from '@expo-google-fonts/manrope';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ToastHost } from '@/components/ui';
import { useReminderSync } from '@/hooks/useReminderSync';
import { configureNotifications } from '@/services/notifications';
import { useAuth } from '@/state/auth';
import { queryClient } from '@/state/queryClient';
import { colors } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync().catch(() => undefined);
configureNotifications();

function AppStack() {
  const status = useAuth((s) => s.status);
  useReminderSync(status === 'signedIn');
  const signedIn = status === 'signedIn';
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background }, animation: 'fade_from_bottom' }}>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(public)" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="mood/new" options={{ presentation: 'modal' }} />
        <Stack.Screen name="sleep/new" options={{ presentation: 'modal' }} />
        <Stack.Screen name="journal/new" options={{ presentation: 'modal' }} />
        <Stack.Screen name="wellness/index" />
        <Stack.Screen name="wellness/[slug]" />
        <Stack.Screen name="resources/index" />
        <Stack.Screen name="resources/[slug]" />
        <Stack.Screen name="reminders/index" />
        <Stack.Screen name="reports/index" />
        <Stack.Screen name="settings/profile" />
        <Stack.Screen name="settings/preferences" />
        <Stack.Screen name="settings/privacy" />
        <Stack.Screen name="settings/verify-email" />
      </Stack.Protected>
      {/* Reachable signed in or out */}
      <Stack.Screen name="support" options={{ presentation: 'modal' }} />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Fraunces_600SemiBold,
    Fraunces_400Regular_Italic,
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
  });
  const status = useAuth((s) => s.status);
  const bootstrap = useAuth((s) => s.bootstrap);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  const ready = fontsLoaded && status !== 'loading';
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);
  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="dark" />
        <AppStack />
        <ToastHost />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
