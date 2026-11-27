import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DayArc } from '@/components/charts/DayArc';
import { Button, Text } from '@/components/ui';
import { colors, spacing } from '@/theme/tokens';

const sample = (h: number, m: number, mood: number, id: string) => {
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return { id, recorded_at: d.toISOString(), mood };
};
const DEMO_NOW = (() => {
  const d = new Date();
  d.setHours(19, 0, 0, 0);
  return d;
})();

const SLIDES: { icon: keyof typeof Ionicons.glyphMap; title: string; text: string }[] = [
  {
    icon: 'sunny-outline',
    title: 'Ta journée, comme la course de la lumière',
    text: 'MoodBalance accompagne les personnes vivant avec un trouble bipolaire : un endroit calme pour noter comment tu vas, au fil de la journée.',
  },
  {
    icon: 'pulse-outline',
    title: 'Plus qu’une note d’humeur',
    text: 'Humeur, énergie, sommeil, et si tu le souhaites anxiété, motivation, activité, agitation ou impulsivité. Deux gestes suffisent, le reste est facultatif.',
  },
  {
    icon: 'moon-outline',
    title: 'Repérer ce qui change pour toi',
    text: 'Tes données sont comparées à tes propres habitudes, jamais à une norme. Des observations prudentes, et un résumé à partager avec ton soignant si tu le veux.',
  },
  {
    icon: 'lock-closed-outline',
    title: 'Tes données restent les tiennes',
    text: 'Journal et notes chiffrés, rien n’est vendu ni partagé. Tu peux tout exporter ou tout supprimer. MoodBalance ne pose pas de diagnostic et ne remplace pas un suivi médical.',
  },
];

export default function Welcome() {
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const list = useRef<FlatList>(null);
  const last = index === SLIDES.length - 1;
  // Explicit offset + state update: works the same on iOS, Android and web (scrollToIndex is unreliable on web).
  const goTo = (i: number) => {
    setIndex(i);
    list.current?.scrollToOffset({ offset: i * width, animated: true });
  };
  const onViewable = useRef(({ viewableItems }: { viewableItems: { index?: number | null }[] }) => {
    if (viewableItems[0]?.index != null) setIndex(viewableItems[0].index);
  }).current;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.top}>
        <Text variant="heading">MoodBalance</Text>
        <Button label="J’ai déjà un compte" variant="quiet" compact onPress={() => router.push('/login')} />
      </View>

      <View style={styles.arc} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <DayArc checkins={index === 0 ? [sample(9, 10, 5, 'a'), sample(13, 30, 6, 'b')] : index === 1 ? [sample(9, 10, 5, 'a'), sample(13, 30, 6, 'b'), sample(17, 45, 7, 'c')] : []} now={DEMO_NOW} />
        <Text variant="caption" muted center>
          Exemple
        </Text>
      </View>

      <FlatList
        ref={list}
        data={SLIDES}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(s) => s.title}
        onViewableItemsChanged={onViewable}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
        renderItem={({ item }) => (
          <View style={[styles.slide, { width }]} accessible accessibilityLabel={`${item.title}. ${item.text}`}>
            <Ionicons name={item.icon} size={26} color={colors.action} />
            <Text variant="display">{item.title}</Text>
            <Text muted>{item.text}</Text>
          </View>
        )}
      />

      <View style={styles.bottom}>
        <View style={styles.dots} accessible accessibilityLabel={`Étape ${index + 1} sur ${SLIDES.length}`}>
          {SLIDES.map((_, i) => (
            <View key={i} style={[styles.dot, i === index && styles.dotOn]} />
          ))}
        </View>
        <Button label={last ? 'Créer mon espace' : 'Continuer'} onPress={() => (last ? router.push('/register') : goTo(index + 1))} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingLeft: spacing.xl, paddingRight: spacing.md, minHeight: 52 },
  arc: { paddingHorizontal: spacing.xl, marginTop: spacing.lg },
  slide: { paddingHorizontal: spacing.xl, paddingTop: spacing.xl, gap: spacing.md },
  bottom: { paddingHorizontal: spacing.xl, paddingBottom: spacing.lg, gap: spacing.lg },
  dots: { flexDirection: 'row', gap: 6, justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, borderWidth: 1.5, borderColor: colors.hairlineStrong },
  dotOn: { width: 24, backgroundColor: colors.action, borderColor: colors.action },
});
