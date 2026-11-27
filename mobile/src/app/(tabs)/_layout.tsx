import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';

import { colors, fonts } from '@/theme/tokens';

const ICONS: Record<string, [keyof typeof Ionicons.glyphMap, keyof typeof Ionicons.glyphMap]> = {
  index: ['home', 'home-outline'],
  track: ['pulse', 'pulse-outline'],
  journal: ['book', 'book-outline'],
  insights: ['analytics', 'analytics-outline'],
  more: ['grid', 'grid-outline'],
};

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 11 },
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, height: 64, paddingTop: 6 },
        tabBarIcon: ({ focused, color }) => <Ionicons name={ICONS[route.name]?.[focused ? 0 : 1] ?? 'ellipse'} size={22} color={color as string} />,
      })}
    >
      <Tabs.Screen name="index" options={{ title: 'Accueil' }} />
      <Tabs.Screen name="track" options={{ title: 'Suivi' }} />
      <Tabs.Screen name="journal" options={{ title: 'Journal' }} />
      <Tabs.Screen name="insights" options={{ title: 'Analyse' }} />
      <Tabs.Screen name="more" options={{ title: 'Plus' }} />
    </Tabs>
  );
}
