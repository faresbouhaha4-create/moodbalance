import { useInfiniteQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { moodApi } from '@/api/endpoints';
import type { MoodEntry } from '@/api/types';
import { Button, EmptyState, ErrorState, LoadingState, Screen, Segmented, Text } from '@/components/ui';
import { SleepOverview } from '@/components/sleep/SleepOverview';
import { usePreferences } from '@/hooks/usePreferences';
import { qk } from '@/state/queryClient';
import { colors, levelColor, radii, spacing } from '@/theme/tokens';
import { DIMENSION_ORDER, DIMENSIONS, longDate, time } from '@/utils/format';

const PAGE = 30;

export default function History() {
  const [tab, setTab] = useState<'checkins' | 'nights'>('checkins');
  return (
    <Screen back title="Historique">
      <Segmented
        label="Type d'historique"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'checkins', label: 'Check-ins' },
          { value: 'nights', label: 'Nuits' },
        ]}
      />
      {tab === 'checkins' ? <CheckinHistory /> : <SleepOverview />}
    </Screen>
  );
}

function CheckinHistory() {
  const { hidden } = usePreferences();
  const q = useInfiniteQuery({
    queryKey: [...qk.mood, 'list'],
    queryFn: ({ pageParam }) => moodApi.list({ limit: PAGE, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.offset + last.items.length < last.total ? last.offset + PAGE : undefined),
  });
  if (q.isPending) return <LoadingState />;
  if (q.isError) return <ErrorState error={q.error} onRetry={q.refetch} />;
  const items = q.data.pages.flatMap((p) => p.items);
  if (!items.length)
    return <EmptyState icon="sunny-outline" title="Ton historique commence ici" text="Chaque check-in s’ajoutera à cette page, jour après jour." action={{ label: 'Faire un check-in', onPress: () => router.push('/mood/new') }} />;

  const byDay = items.reduce<Record<string, MoodEntry[]>>((acc, e) => ((acc[e.local_date] ??= []).push(e), acc), {});

  return (
    <View style={{ marginTop: spacing.sm }}>
      {Object.entries(byDay).map(([day, entries]) => (
        <View key={day} style={styles.day}>
          <Text variant="heading" accessibilityRole="header">
            {longDate(day).replace(/^./, (c) => c.toUpperCase())}
          </Text>
          {entries.map((e) => (
            <Entry key={e.id} e={e} hideMood={hidden.has('mood')} hidden={hidden} />
          ))}
        </View>
      ))}
      {q.hasNextPage && <Button label="Voir plus" variant="quiet" loading={q.isFetchingNextPage} onPress={() => q.fetchNextPage()} style={{ marginTop: spacing.lg }} />}
    </View>
  );
}

function Entry({ e, hideMood, hidden }: { e: MoodEntry; hideMood: boolean; hidden: Set<string> }) {
  const dims = [
    ...(hideMood ? [] : [`Humeur ${e.mood}`]),
    ...DIMENSION_ORDER.filter((k) => !hidden.has(k) && e[k] != null).map((k) => `${DIMENSIONS[k].label} ${e[k]}`),
  ];
  const edited = new Date(e.updated_at).getTime() - new Date(e.created_at).getTime() > 60_000;
  const stamps = [edited && 'modifié', e.note && 'note'].filter(Boolean) as string[];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Check-in de ${time(e.recorded_at)}${hideMood ? '' : `, humeur ${e.mood} sur 10`}. ${dims.join(', ')}. Modifier`}
      onPress={() => router.push({ pathname: '/mood/new', params: { id: e.id } })}
      style={({ pressed }) => [styles.entry, pressed && { backgroundColor: colors.sunk }]}
    >
      <View style={styles.entryLeft}>
        <Text variant="small" muted tabular>
          {time(e.recorded_at)}
        </Text>
        {!hideMood && (
          <View style={[styles.moodTile, { backgroundColor: levelColor(e.mood) }]}>
            <Text variant="figureXs" color={e.mood <= 2 ? colors.raised : colors.text} tabular>
              {e.mood}
            </Text>
          </View>
        )}
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        {dims.length > 0 && <Text variant="small">{dims.join(' · ')}</Text>}
        {(e.emotions.length > 0 || e.factors.length > 0) && (
          <Text variant="small" muted numberOfLines={2}>
            {[...e.emotions.map((x) => x.name), ...e.factors].join(', ')}
          </Text>
        )}
        {e.note ? (
          <Text variant="small" color={colors.textMuted} numberOfLines={2} style={{ fontFamily: 'AtkinsonHyperlegible_400Regular_Italic' }}>
            {e.note}
          </Text>
        ) : null}
        {stamps.length > 0 && (
          <View style={styles.stamps}>
            {stamps.map((s) => (
              <Text key={s} variant="caption" muted style={styles.stamp}>
                {s}
              </Text>
            ))}
          </View>
        )}
        {dims.length <= 1 && !e.emotions.length && !e.factors.length && !e.note && (
          <Text variant="small" muted>
            Check-in rapide
          </Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  day: { gap: spacing.xs, marginTop: spacing.xl },
  entry: { flexDirection: 'row', gap: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.hairline, minHeight: 64 },
  entryLeft: { width: 52, alignItems: 'flex-start', gap: 6 },
  moodTile: { width: 40, height: 40, borderRadius: radii.sm, alignItems: 'center', justifyContent: 'center' },
  stamps: { flexDirection: 'row', gap: spacing.xs },
  stamp: { borderWidth: 1, borderColor: colors.hairlineStrong, borderRadius: radii.pill, paddingHorizontal: 8, paddingVertical: 1 },
});
