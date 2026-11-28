import { AtkinsonHyperlegible_400Regular, AtkinsonHyperlegible_400Regular_Italic, AtkinsonHyperlegible_700Bold } from '@expo-google-fonts/atkinson-hyperlegible';
import { BricolageGrotesque_500Medium, BricolageGrotesque_600SemiBold } from '@expo-google-fonts/bricolage-grotesque';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ToastHost } from '@/components/ui';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useReminderSync } from '@/hooks/useReminderSync';
import { configureNotifications } from '@/services/notifications';
import { useAuth } from '@/state/auth';
import { queryClient } from '@/state/queryClient';
import { colors } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync().catch(() => undefined);
configureNotifications();

const SIGNED_IN_SCREENS = [
  'sleep/index',
  'plan',
  'wellness/index',
  'wellness/[slug]',
  'resources/index',
  'resources/[slug]',
  'reminders/index',
  'reports/index',
  'settings/index',
  'settings/profile',
  'settings/preferences',
  'settings/privacy',
  'settings/verify-email',
  'settings/contacts',
  'assistant/[id]',
  'assistant/settings',
];

function AppStack() {
  const status = useAuth((s) => s.status);
  const reduced = useReducedMotion();
  useReminderSync(status === 'signedIn');
  const signedIn = status === 'signedIn';
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        // Native push/sheet transitions; a crossfade when the person asked for less motion.
        animation: reduced ? 'fade' : 'default',
      }}
    >
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(public)" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="mood/new" options={{ presentation: 'modal' }} />
        <Stack.Screen name="sleep/new" options={{ presentation: 'modal' }} />
        <Stack.Screen name="journal/new" options={{ presentation: 'modal' }} />
        {SIGNED_IN_SCREENS.map((name) => (
          <Stack.Screen key={name} name={name} />
        ))}
      </Stack.Protected>
      {/* Crisis information stays reachable signed in or out */}
      <Stack.Screen name="crisis" options={{ presentation: 'modal' }} />
      <Stack.Screen name="sos" options={{ presentation: 'modal' }} />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    BricolageGrotesque_500Medium,
    BricolageGrotesque_600SemiBold,
    AtkinsonHyperlegible_400Regular,
    AtkinsonHyperlegible_400Regular_Italic,
    AtkinsonHyperlegible_700Bold,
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
