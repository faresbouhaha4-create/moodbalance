import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Text } from '@/components/ui';
import { colors, radii, spacing } from '@/theme/tokens';

const SLIDES: { icon: keyof typeof Ionicons.glyphMap; kicker: string; title: string; text: string }[] = [
  {
    icon: 'moon-outline',
    kicker: 'Bienvenue',
    title: 'Un espace calme pour suivre tes variations',
    text: "MoodBalance accompagne les personnes vivant avec un trouble cyclothymique, pour rendre le suivi émotionnel plus simple et plus compréhensible.",
  },
  {
    icon: 'pulse-outline',
    kicker: 'Comment ça marche',
    title: 'Quelques secondes, quand tu veux',
    text: "Note ton humeur, ton énergie, ton stress et ton sommeil. Tu peux faire plusieurs observations par jour, avec tes propres mots.",
  },
  {
    icon: 'analytics-outline',
    kicker: 'Ce que tu y gagnes',
    title: 'Repérer tes rythmes, préparer tes échanges',
    text: 'Visualise tes tendances, écris dans un journal privé, pratique des exercices apaisants et prépare un résumé pour ton ou ta professionnel·le de santé.',
  },
  {
    icon: 'lock-closed-outline',
    kicker: 'Confidentialité',
    title: 'Tes données t’appartiennent',
    text: "Ton journal est chiffré, jamais vendu, jamais partagé. Tu peux exporter ou supprimer toutes tes données à tout moment.",
  },
];

export default function Welcome() {
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const list = useRef<FlatList>(null);
  const last = index === SLIDES.length - 1;

  const onViewable = useRef(({ viewableItems }: { viewableItems: { index?: number | null }[] }) => {
    if (viewableItems[0]?.index != null) setIndex(viewableItems[0].index);
  }).current;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.top}>
        <Text variant="heading" color={colors.textInverse}>
          MoodBalance
        </Text>
        <Button label="J'ai un compte" variant="ghost" compact onPress={() => router.push('/login')} style={{ opacity: 0.95 }} />
      </View>
      <FlatList
        ref={list}
        data={SLIDES}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(s) => s.title}
        onViewableItemsChanged={onViewable}
        viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
        renderItem={({ item }) => (
          <View style={[styles.slide, { width }]} accessible accessibilityLabel={`${item.kicker}. ${item.title}. ${item.text}`}>
            <View style={styles.orb}>
              <View style={styles.orbInner}>
                <Ionicons name={item.icon} size={44} color={colors.textInverse} />
              </View>
            </View>
            <Text variant="caption" color="#B7AEE8">
              {item.kicker.toUpperCase()}
            </Text>
            <Text variant="display" color={colors.textInverse}>
              {item.title}
            </Text>
            <Text color={colors.textInverseMuted}>{item.text}</Text>
          </View>
        )}
      />
      <View style={styles.bottom}>
        <View style={styles.dots} accessibilityLabel={`Étape ${index + 1} sur ${SLIDES.length}`}>
          {SLIDES.map((_, i) => (
            <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
          ))}
        </View>
        <Button
          label={last ? 'Créer mon espace' : 'Continuer'}
          variant="inverse"
          onPress={() => (last ? router.push('/register') : list.current?.scrollToIndex({ index: index + 1 }))}
        />
        <Text variant="small" color={colors.textInverseMuted} center>
          MoodBalance est une application de bien-être. Elle ne pose pas de diagnostic et ne remplace pas un suivi médical.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.hero },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.xl, paddingTop: spacing.sm },
  slide: { paddingHorizontal: spacing.xl, justifyContent: 'center', gap: spacing.md },
  orb: { width: 140, height: 140, borderRadius: 70, backgroundColor: 'rgba(139,127,209,0.18)', alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xl },
  orbInner: { width: 96, height: 96, borderRadius: 48, backgroundColor: 'rgba(139,127,209,0.45)', alignItems: 'center', justifyContent: 'center' },
  bottom: { padding: spacing.xl, gap: spacing.lg },
  dots: { flexDirection: 'row', gap: 6, justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: radii.pill, backgroundColor: 'rgba(255,255,255,0.25)' },
  dotActive: { width: 24, backgroundColor: colors.textInverse },
});
