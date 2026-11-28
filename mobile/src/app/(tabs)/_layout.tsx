import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, fonts } from '@/theme/tokens';

const ICONS: Record<string, [keyof typeof Ionicons.glyphMap, keyof typeof Ionicons.glyphMap]> = {
  index: ['sunny', 'sunny-outline'],
  history: ['calendar', 'calendar-outline'],
  journal: ['book', 'book-outline'],
  assistant: ['chatbubbles', 'chatbubbles-outline'],
  insights: ['analytics', 'analytics-outline'],
  support: ['heart', 'heart-outline'],
};

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.action,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontFamily: fonts.body, fontSize: 12 },
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopColor: colors.hairline,
          height: (Platform.OS === 'ios' ? 52 : 60) + insets.bottom,
          paddingTop: 6,
          elevation: 0,
        },
        tabBarIcon: ({ focused, color }) => <Ionicons name={ICONS[route.name]?.[focused ? 0 : 1] ?? 'ellipse'} size={23} color={color as string} />,
      })}
    >
      <Tabs.Screen name="index" options={{ title: "Aujourd'hui" }} />
      <Tabs.Screen name="journal" options={{ title: 'Journal' }} />
      {/* « Mon assistant » sits in the middle: a place to be heard, one tap away */}
      <Tabs.Screen name="assistant" options={{ title: 'Parler' }} />
      <Tabs.Screen name="insights" options={{ title: 'Analyse' }} />
      <Tabs.Screen name="support" options={{ title: 'Soutien' }} />
      {/* Reached from « Cette semaine » on the home screen; not a tab any more */}
      <Tabs.Screen name="history" options={{ href: null, title: 'Historique' }} />
    </Tabs>
  );
}
