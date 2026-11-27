import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { wellnessApi } from '@/api/endpoints';
import type { ExerciseCategory } from '@/api/types';
import { Chip, EmptyState, ErrorState, Group, LoadingState, Note, Row, Screen, Text } from '@/components/ui';
import { qk } from '@/state/queryClient';
import { spacing } from '@/theme/tokens';
import { EXERCISE_CATEGORY } from '@/utils/format';

export default function Practices() {
  const [category, setCategory] = useState<ExerciseCategory | null>(null);
  const exercises = useQuery({ queryKey: qk.exercises, queryFn: () => wellnessApi.exercises() });
  const progress = useQuery({ queryKey: qk.progress, queryFn: wellnessApi.progress });
  const list = (exercises.data ?? []).filter((e) => !category || e.category === category);

  return (
    <Screen back title="Pratiques apaisantes" subtitle="Courtes et facultatives. Elles ne remplacent pas un traitement.">
      {progress.data && progress.data.total_sessions > 0 && (
        <Text variant="small" muted>
          {progress.data.sessions_last_7_days} séance{progress.data.sessions_last_7_days > 1 ? 's' : ''} ces 7 jours · {progress.data.total_minutes} min au total
        </Text>
      )}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm, paddingVertical: spacing.xs }}>
        <Chip label="Toutes" selected={!category} onPress={() => setCategory(null)} />
        {(Object.keys(EXERCISE_CATEGORY) as ExerciseCategory[]).map((c) => (
          <Chip key={c} label={EXERCISE_CATEGORY[c].label} icon={EXERCISE_CATEGORY[c].icon} selected={category === c} onPress={() => setCategory(category === c ? null : c)} />
        ))}
      </ScrollView>
      {exercises.isPending ? (
        <LoadingState />
      ) : exercises.isError ? (
        <ErrorState error={exercises.error} onRetry={exercises.refetch} />
      ) : list.length === 0 ? (
        <EmptyState icon="leaf-outline" title="Aucune pratique dans cette catégorie" />
      ) : (
        <Group>
          {list.map((e, i) => (
            <Row
              key={e.id}
              icon={EXERCISE_CATEGORY[e.category].icon}
              title={e.title}
              subtitle={`${EXERCISE_CATEGORY[e.category].label} · ${e.duration_minutes} min${e.completed_count ? ` · faite ${e.completed_count} fois` : ''}`}
              onPress={() => router.push(`/wellness/${e.slug}`)}
              last={i === list.length - 1}
            />
          ))}
        </Group>
      )}
      <View style={{ marginTop: spacing.lg }}>
        <Note>Les jours d’énergie haute, préfère les pratiques lentes (expiration longue, relaxation) : elles n’ajoutent pas de stimulation.</Note>
      </View>
    </Screen>
  );
}
