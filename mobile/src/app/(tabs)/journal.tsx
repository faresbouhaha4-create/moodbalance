import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { journalApi } from '@/api/endpoints';
import { Button, Card, Chip, EmptyState, ErrorState, LoadingState, Screen, Text, TextField } from '@/components/ui';
import { qk } from '@/state/queryClient';
import { colors, spacing } from '@/theme/tokens';
import { longDate } from '@/utils/format';

const PAGE = 20;

function useDebounced<T>(value: T, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export default function Journal() {
  const [search, setSearch] = useState('');
  const [tag, setTag] = useState<string | null>(null);
  const q = useDebounced(search.trim());
  const tags = useQuery({ queryKey: qk.tags, queryFn: journalApi.tags });
  const entries = useInfiniteQuery({
    queryKey: [...qk.journal, 'list', q, tag],
    queryFn: ({ pageParam }) => journalApi.list({ q: q || undefined, tag: tag ?? undefined, limit: PAGE, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.offset + last.items.length < last.total ? last.offset + PAGE : undefined),
  });
  const items = entries.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <Screen title="Journal" subtitle="Ton espace privé. Écris à ton rythme." right={<Button label="Écrire" icon="create-outline" compact onPress={() => router.push('/journal/new')} />}>
      <TextField label="Rechercher" value={search} onChangeText={setSearch} placeholder="Un mot, une émotion…" returnKeyType="search" />
      {!!tags.data?.length && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
          <Chip label="Tout" selected={!tag} onPress={() => setTag(null)} />
          {tags.data.map((t) => (
            <Chip key={t.id} label={t.name} selected={tag === t.name} onPress={() => setTag(tag === t.name ? null : t.name)} />
          ))}
        </ScrollView>
      )}
      {entries.isPending ? (
        <LoadingState />
      ) : entries.isError ? (
        <ErrorState error={entries.error} onRetry={entries.refetch} />
      ) : items.length === 0 ? (
        q || tag ? (
          <EmptyState icon="search-outline" title="Aucun résultat" text="Essaie un autre mot ou un autre tag." />
        ) : (
          <EmptyState icon="book-outline" title="Ton journal est vide" text="Quelques mots suffisent. Personne d'autre que toi ne peut les lire." action={{ label: 'Écrire ma première entrée', onPress: () => router.push('/journal/new') }} />
        )
      ) : (
        <View style={{ gap: spacing.md }}>
          <Text variant="small" muted>
            {entries.data.pages[0].total} entrée{entries.data.pages[0].total > 1 ? 's' : ''}
          </Text>
          {items.map((e) => (
            <Card key={e.id} onPress={() => router.push({ pathname: '/journal/new', params: { id: e.id } })} accessibilityLabel={`${e.title ?? 'Entrée'} du ${longDate(e.entry_date)}. Ouvrir`}>
              <Text variant="caption" muted>
                {longDate(e.entry_date).toUpperCase()}
              </Text>
              {e.title ? <Text variant="heading">{e.title}</Text> : null}
              <Text numberOfLines={3} color={colors.textMuted}>
                {e.content}
              </Text>
              {(e.tags.length > 0 || e.emotions.length > 0) && (
                <Text variant="small" color={colors.primary}>
                  {[...e.tags.map((t) => `#${t.name}`), ...e.emotions].join('  ')}
                </Text>
              )}
            </Card>
          ))}
          {entries.hasNextPage && <Button label="Voir plus" variant="ghost" loading={entries.isFetchingNextPage} onPress={() => entries.fetchNextPage()} />}
        </View>
      )}
    </Screen>
  );
}
