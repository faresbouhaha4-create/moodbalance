import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';

import { resourcesApi } from '@/api/endpoints';
import type { ResourceCategory } from '@/api/types';
import { Chip, EmptyState, ErrorState, Group, LoadingState, Note, Row, Screen } from '@/components/ui';
import { qk } from '@/state/queryClient';
import { spacing } from '@/theme/tokens';
import { RESOURCE_CATEGORY } from '@/utils/format';

export default function Resources() {
  const [category, setCategory] = useState<ResourceCategory | 'saved' | null>(null);
  const q = useQuery({ queryKey: qk.resources, queryFn: () => resourcesApi.list() });
  const items = (q.data ?? []).filter((r) => (category === 'saved' ? r.saved : !category || r.category === category));
  const pending = (q.data ?? []).some((r) => r.review_status !== 'approved');

  return (
    <Screen back title="Comprendre" subtitle="Des repères sourcés, à lire à ton rythme.">
      {pending && <Note icon="time-outline">Ces articles sont en attente de validation par des professionnel·les de santé. Ils ne remplacent pas un avis médical.</Note>}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm, paddingVertical: spacing.xs }}>
        <Chip label="Tous" selected={!category} onPress={() => setCategory(null)} />
        <Chip label="Enregistrés" icon="bookmark-outline" selected={category === 'saved'} onPress={() => setCategory(category === 'saved' ? null : 'saved')} />
        {(Object.keys(RESOURCE_CATEGORY) as ResourceCategory[]).map((c) => (
          <Chip key={c} label={RESOURCE_CATEGORY[c]} selected={category === c} onPress={() => setCategory(category === c ? null : c)} />
        ))}
      </ScrollView>
      {q.isPending ? (
        <LoadingState />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={q.refetch} />
      ) : items.length === 0 ? (
        <EmptyState icon="library-outline" title={category === 'saved' ? 'Aucun article enregistré' : 'Aucun article ici pour le moment'} />
      ) : (
        <Group>
          {items.map((r, i) => (
            <Row
              key={r.id}
              title={r.title}
              subtitle={`${r.summary}\n${RESOURCE_CATEGORY[r.category]} · ${r.reading_minutes} min${r.saved ? ' · enregistré' : ''}`}
              onPress={() => router.push(`/resources/${r.slug}`)}
              last={i === items.length - 1}
            />
          ))}
        </Group>
      )}
    </Screen>
  );
}
