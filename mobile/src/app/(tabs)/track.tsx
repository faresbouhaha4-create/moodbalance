import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { moodApi, sleepApi } from '@/api/endpoints';
import type { MoodEntry, SleepRecord, SleepStats } from '@/api/types';
import { BarChart } from '@/components/charts/LineChart';
import { Button, Card, EmptyState, ErrorState, LoadingState, Screen, Section, Segmented, Text } from '@/components/ui';
import { usePreferences } from '@/hooks/usePreferences';
import { qk } from '@/state/queryClient';
import { colors, radii, spacing } from '@/theme/tokens';
import { dayMonth, duration, longDate, time, weekdayShort } from '@/utils/format';

const PAGE = 30;

export default function Track() {
  const [tab, setTab] = useState<'mood' | 'sleep'>('mood');
  return (
    <Screen title="Suivi" subtitle="Ton historique, observation par observation.">
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'mood', label: 'Humeur' },
          { value: 'sleep', label: 'Sommeil' },
        ]}
      />
      {tab === 'mood' ? <MoodHistory /> : <SleepHistory />}
    </Screen>
  );
}

function MoodHistory() {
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
  if (!items.length) return <EmptyState icon="happy-outline" title="Aucune observation pour l'instant" text="Ton premier check-in apparaîtra ici." action={{ label: 'Faire un check-in', onPress: () => router.push('/mood/new') }} />;

  const byDay = items.reduce<Record<string, MoodEntry[]>>((acc, e) => ((acc[e.local_date] ??= []).push(e), acc), {});
  return (
    <View>
      <Button label="Nouvelle observation" icon="add" variant="secondary" onPress={() => router.push('/mood/new')} style={{ marginTop: spacing.md }} />
      {Object.entries(byDay).map(([day, entries]) => (
        <Section key={day} title={longDate(day)}>
          {entries.map((e) => (
            <Card key={e.id} onPress={() => router.push({ pathname: '/mood/new', params: { id: e.id } })} accessibilityLabel={`Observation de ${time(e.recorded_at)}, humeur ${e.mood} sur 10. Modifier`}>
              <View style={styles.entryHead}>
                <Text variant="small" muted>
                  {time(e.recorded_at)}
                </Text>
                <View style={styles.pills}>
                  {!hidden.has('mood') && <Pill label="Humeur" value={e.mood} color={colors.metric.mood} />}
                  {!hidden.has('energy') && e.energy != null && <Pill label="Énergie" value={e.energy} color={colors.metric.energy} />}
                  {!hidden.has('stress') && e.stress != null && <Pill label="Stress" value={e.stress} color={colors.metric.stress} />}
                  {!hidden.has('irritability') && e.irritability != null && <Pill label="Irrit." value={e.irritability} color={colors.metric.irritability} />}
                </View>
              </View>
              {(e.emotions.length > 0 || e.factors.length > 0) && (
                <Text variant="small" muted numberOfLines={2}>
                  {[...e.emotions.map((x) => x.name), ...e.factors].join(' · ')}
                </Text>
              )}
              {e.note ? <Text numberOfLines={2}>{e.note}</Text> : null}
            </Card>
          ))}
        </Section>
      ))}
      {q.hasNextPage && <Button label="Voir plus" variant="ghost" loading={q.isFetchingNextPage} onPress={() => q.fetchNextPage()} style={{ marginTop: spacing.lg }} />}
    </View>
  );
}

function Pill({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <View style={[styles.pill, { backgroundColor: `${color}22` }]} accessible accessibilityLabel={`${label} ${value}`}>
      <Text variant="caption" color={colors.text}>
        {label} {value}
      </Text>
    </View>
  );
}

function SleepHistory() {
  const [period, setPeriod] = useState<SleepStats['period']>('week');
  const stats = useQuery({ queryKey: qk.sleepStats(period), queryFn: () => sleepApi.stats(period) });
  const list = useQuery({ queryKey: [...qk.sleep, 'list'], queryFn: () => sleepApi.list({ limit: 60 }) });

  return (
    <View>
      <Button label="Enregistrer une nuit" icon="add" variant="secondary" onPress={() => router.push('/sleep/new')} style={{ marginTop: spacing.md }} />
      <Section title="Statistiques">
        <Segmented
          value={period}
          onChange={setPeriod}
          options={[
            { value: 'day', label: 'Jour' },
            { value: 'week', label: '7 jours' },
            { value: 'month', label: '30 jours' },
          ]}
        />
        {stats.isPending ? (
          <LoadingState lines={1} />
        ) : stats.isError ? (
          <ErrorState error={stats.error} onRetry={stats.refetch} />
        ) : (
          <Card>
            <View style={styles.statGrid}>
              <Stat label="Durée moyenne" value={duration(stats.data.average_duration_minutes)} />
              <Stat label="Qualité moyenne" value={stats.data.average_quality ? `${stats.data.average_quality}/5` : '—'} />
              <Stat label="Nuits notées" value={String(stats.data.nights_recorded)} />
              <Stat label="Réveils (moy.)" value={stats.data.average_awakenings?.toString() ?? '—'} />
            </View>
            {period !== 'day' && stats.data.daily.length > 1 && (
              <BarChart
                accessibilityLabel="Durée de sommeil par nuit"
                values={stats.data.daily.slice(-14).map((d) => d.minutes / 60)}
                labels={stats.data.daily.slice(-14).map((d) => (period === 'week' ? weekdayShort(d.date) : dayMonth(d.date).split(' ')[0]))}
                max={12}
                color={colors.metric.sleep}
                format={(v) => (period === 'week' ? `${v.toFixed(1)}` : '')}
              />
            )}
            {stats.data.bedtime_variability_minutes != null && (
              <Text variant="small" muted>
                Écart typique de l'heure du coucher : environ {Math.round(stats.data.bedtime_variability_minutes)} min.
              </Text>
            )}
          </Card>
        )}
      </Section>
      <Section title="Nuits enregistrées">
        {list.isPending ? (
          <LoadingState lines={2} />
        ) : list.isError ? (
          <ErrorState error={list.error} onRetry={list.refetch} />
        ) : list.data.items.length === 0 ? (
          <EmptyState icon="moon-outline" title="Aucune nuit enregistrée" text="Note l'heure de ton coucher et de ton réveil, la durée est calculée pour toi." />
        ) : (
          list.data.items.map((r: SleepRecord) => (
            <Card key={r.id} onPress={() => router.push({ pathname: '/sleep/new', params: { id: r.id } })} accessibilityLabel={`Nuit du ${longDate(r.sleep_date)}, ${duration(r.duration_minutes)}. Modifier`}>
              <View style={styles.entryHead}>
                <View>
                  <Text variant="bodyStrong">{longDate(r.sleep_date)}</Text>
                  <Text variant="small" muted>
                    {time(r.bedtime)} → {time(r.wake_time)} · {r.awakenings} réveil{r.awakenings > 1 ? 's' : ''}
                  </Text>
                </View>
                <Text variant="heading" color={colors.metric.sleep}>
                  {duration(r.duration_minutes)}
                </Text>
              </View>
            </Card>
          ))
        )}
      </Section>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text variant="heading">{value}</Text>
      <Text variant="caption" muted>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  entryHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  pills: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radii.pill },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.md, marginBottom: spacing.md },
  stat: { width: '50%', gap: 2 },
});
