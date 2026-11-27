import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { journalApi } from '@/api/endpoints';
import { Button, Chip, EmptyState, ErrorState, LoadingState, Screen, Text, TextField } from '@/components/ui';
import { qk } from '@/state/queryClient';
import { colors, spacing } from '@/theme/tokens';
import { dayMonth, longDate, parseDay } from '@/utils/format';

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
    <Screen title="Journal" subtitle="Ton espace privé et chiffré. Écris à ton rythme." right={<Button label="Écrire" icon="create-outline" compact onPress={() => router.push('/journal/new')} />}>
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
        <View>
          <Text variant="small" muted style={{ marginTop: spacing.sm }}>
            {entries.data.pages[0].total} entrée{entries.data.pages[0].total > 1 ? 's' : ''}
          </Text>
          {items.map((e) => {
            const d = parseDay(e.entry_date);
            return (
              <Pressable
                key={e.id}
                accessibilityRole="button"
                accessibilityLabel={`${e.title ?? 'Entrée'} du ${longDate(e.entry_date)}. Ouvrir`}
                onPress={() => router.push({ pathname: '/journal/new', params: { id: e.id } })}
                style={({ pressed }) => [styles.entry, pressed && { backgroundColor: colors.sunk }]}
              >
                <View style={styles.date}>
                  <Text variant="figureSmall" tabular>
                    {d.getDate()}
                  </Text>
                  <Text variant="caption" muted>
                    {dayMonth(e.entry_date).split(' ')[1]}
                  </Text>
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  {e.title ? <Text variant="bodyStrong">{e.title}</Text> : null}
                  <Text numberOfLines={e.title ? 2 : 3} color={colors.textMuted}>
                    {e.content}
                  </Text>
                  {(e.tags.length > 0 || e.emotions.length > 0 || e.mood_entry_id) && (
                    <Text variant="small" muted numberOfLines={1}>
                      {[...e.tags.map((t) => `#${t.name}`), ...e.emotions, e.mood_entry_id ? 'lié à un check-in' : null].filter(Boolean).join(' · ')}
                    </Text>
                  )}
                </View>
              </Pressable>
            );
          })}
          {entries.hasNextPage && <Button label="Voir plus" variant="quiet" loading={entries.isFetchingNextPage} onPress={() => entries.fetchNextPage()} style={{ marginTop: spacing.md }} />}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  entry: { flexDirection: 'row', gap: spacing.lg, paddingVertical: spacing.lg, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.hairline },
  date: { width: 44, alignItems: 'flex-start' },
});
