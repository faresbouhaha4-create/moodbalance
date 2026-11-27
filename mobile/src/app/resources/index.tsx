import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';

import { resourcesApi } from '@/api/endpoints';
import type { ResourceCategory } from '@/api/types';
import { Card, Chip, EmptyState, ErrorState, LoadingState, Screen, Text } from '@/components/ui';
import { qk } from '@/state/queryClient';
import { colors, spacing } from '@/theme/tokens';
import { RESOURCE_CATEGORY } from '@/utils/format';

export default function Resources() {
  const [category, setCategory] = useState<ResourceCategory | 'saved' | null>(null);
  const q = useQuery({ queryKey: qk.resources, queryFn: () => resourcesApi.list() });
  const items = (q.data ?? []).filter((r) => (category === 'saved' ? r.saved : !category || r.category === category));

  return (
    <Screen back title="Ressources" subtitle="Des repères fiables, sourcés, à lire à ton rythme.">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
        <Chip label="Tout" selected={!category} onPress={() => setCategory(null)} />
        <Chip label="Enregistrées" icon="bookmark-outline" selected={category === 'saved'} onPress={() => setCategory(category === 'saved' ? null : 'saved')} />
        {(Object.keys(RESOURCE_CATEGORY) as ResourceCategory[]).map((c) => (
          <Chip key={c} label={RESOURCE_CATEGORY[c]} selected={category === c} onPress={() => setCategory(category === c ? null : c)} />
        ))}
      </ScrollView>
      {q.isPending ? (
        <LoadingState />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={q.refetch} />
      ) : items.length === 0 ? (
        <EmptyState icon="library-outline" title={category === 'saved' ? 'Aucune ressource enregistrée' : 'Aucune ressource ici pour le moment'} />
      ) : (
        items.map((r) => (
          <Card key={r.id} onPress={() => router.push(`/resources/${r.slug}`)} accessibilityLabel={`${r.title}. ${r.reading_minutes} minutes de lecture`}>
            <Text variant="caption" color={colors.primary}>
              {RESOURCE_CATEGORY[r.category].toUpperCase()} · {r.reading_minutes} MIN
            </Text>
            <Text variant="heading">{r.title}</Text>
            <Text variant="small" muted>
              {r.summary}
            </Text>
            {r.review_status !== 'approved' && (
              <Text variant="caption" color={colors.warning}>
                En attente de validation clinique
              </Text>
            )}
          </Card>
        ))
      )}
    </Screen>
  );
}
