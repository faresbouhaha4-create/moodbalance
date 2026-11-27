import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { wellnessApi } from '@/api/endpoints';
import type { ExerciseCategory } from '@/api/types';
import { Card, Chip, EmptyState, ErrorState, LoadingState, Row, Screen, Text } from '@/components/ui';
import { qk } from '@/state/queryClient';
import { colors, spacing } from '@/theme/tokens';
import { EXERCISE_CATEGORY } from '@/utils/format';

export default function WellnessLibrary() {
  const [category, setCategory] = useState<ExerciseCategory | null>(null);
  const exercises = useQuery({ queryKey: qk.exercises, queryFn: () => wellnessApi.exercises() });
  const progress = useQuery({ queryKey: qk.progress, queryFn: wellnessApi.progress });
  const list = (exercises.data ?? []).filter((e) => !category || e.category === category);

  return (
    <Screen back title="Bien-être" subtitle="Des pratiques courtes et facultatives. Elles ne remplacent pas un traitement.">
      {progress.data && progress.data.total_sessions > 0 && (
        <Card tone="hero">
          <View style={styles.stats}>
            <Stat value={progress.data.sessions_last_7_days} label="séances cette semaine" />
            <Stat value={progress.data.total_minutes} label="minutes au total" />
          </View>
        </Card>
      )}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
        <Chip label="Tout" selected={!category} onPress={() => setCategory(null)} />
        {(Object.keys(EXERCISE_CATEGORY) as ExerciseCategory[]).map((c) => (
          <Chip key={c} label={EXERCISE_CATEGORY[c].label} icon={EXERCISE_CATEGORY[c].icon} selected={category === c} onPress={() => setCategory(category === c ? null : c)} />
        ))}
      </ScrollView>
      {exercises.isPending ? (
        <LoadingState />
      ) : exercises.isError ? (
        <ErrorState error={exercises.error} onRetry={exercises.refetch} />
      ) : list.length === 0 ? (
        <EmptyState icon="leaf-outline" title="Aucun exercice dans cette catégorie" />
      ) : (
        list.map((e) => (
          <Card key={e.id} onPress={() => router.push(`/wellness/${e.slug}`)} accessibilityLabel={`${e.title}, ${e.duration_minutes} minutes`}>
            <Row icon={EXERCISE_CATEGORY[e.category].icon} title={e.title} subtitle={`${EXERCISE_CATEGORY[e.category].label} · ${e.duration_minutes} min${e.completed_count ? ` · fait ${e.completed_count}×` : ''}`} />
            <Text variant="small" muted numberOfLines={2}>
              {e.description}
            </Text>
          </Card>
        ))
      )}
    </Screen>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text variant="metric" color={colors.textInverse}>
        {value}
      </Text>
      <Text variant="small" color={colors.textInverseMuted}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({ stats: { flexDirection: 'row', gap: spacing.lg } });
