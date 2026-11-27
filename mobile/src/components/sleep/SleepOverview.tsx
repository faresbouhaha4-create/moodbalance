import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { sleepApi } from '@/api/endpoints';
import type { SleepStats } from '@/api/types';
import { SleepTimeline } from '@/components/charts/Charts';
import { Button, EmptyState, ErrorState, Group, LoadingState, Row, Section, Segmented, Text } from '@/components/ui';
import { qk } from '@/state/queryClient';
import { colors, spacing } from '@/theme/tokens';
import { duration, longDate, time } from '@/utils/format';

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.figure} accessible accessibilityLabel={`${label} : ${value}`}>
      <Text variant="figureSmall" tabular>
        {value}
      </Text>
      <Text variant="caption" muted>
        {label}
      </Text>
    </View>
  );
}

/** Sleep as a central indicator: nights on a true clock axis, regularity, averages, history. */
export function SleepOverview() {
  const [period, setPeriod] = useState<SleepStats['period']>('week');
  const stats = useQuery({ queryKey: qk.sleepStats(period), queryFn: () => sleepApi.stats(period) });
  const list = useQuery({ queryKey: [...qk.sleep, 'list'], queryFn: () => sleepApi.list({ limit: 60 }) });

  if (list.isPending) return <LoadingState lines={2} />;
  if (list.isError) return <ErrorState error={list.error} onRetry={list.refetch} />;
  const nights = list.data.items;

  return (
    <View>
      <Button label="Noter une nuit" icon="moon-outline" variant="secondary" onPress={() => router.push('/sleep/new')} style={{ marginTop: spacing.md }} />
      {nights.length === 0 ? (
        <EmptyState icon="moon-outline" title="Aucune nuit pour l’instant" text="Note l’heure du coucher et du réveil : la durée et la régularité se calculent pour toi." />
      ) : (
        <>
          <Section title="Tes dernières nuits">
            <SleepTimeline nights={nights.slice(0, 7)} onPressNight={(nid) => router.push({ pathname: '/sleep/new', params: { id: nid } })} />
            <Text variant="caption" muted>
              Chaque barre est placée à l’heure réelle du coucher et du réveil.
            </Text>
          </Section>

          <Section title="En chiffres">
            <Segmented
              label="Période"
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
              <View style={styles.figures}>
                <Figure label="Durée moyenne" value={duration(stats.data.average_duration_minutes)} />
                <Figure label="Nuits notées" value={String(stats.data.nights_recorded)} />
                <Figure label="Qualité ressentie" value={stats.data.average_quality ? `${stats.data.average_quality}/5` : '—'} />
                <Figure label="Écart du coucher" value={stats.data.bedtime_variability_minutes != null ? `± ${Math.round(stats.data.bedtime_variability_minutes)} min` : '—'} />
              </View>
            )}
          </Section>

          <Section title="Historique">
            <Group>
              {nights.slice(0, 30).map((n, i) => (
                <Row
                  key={n.id}
                  title={longDate(n.sleep_date).replace(/^./, (c) => c.toUpperCase())}
                  subtitle={`${time(n.bedtime)} → ${time(n.wake_time)} · ${n.awakenings} réveil${n.awakenings > 1 ? 's' : ''}${n.quality ? ` · qualité ${n.quality}/5` : ''}`}
                  value={duration(n.duration_minutes)}
                  onPress={() => router.push({ pathname: '/sleep/new', params: { id: n.id } })}
                  last={i === Math.min(nights.length, 30) - 1}
                />
              ))}
            </Group>
          </Section>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  figures: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.lg, marginTop: spacing.sm },
  figure: { width: '50%', gap: 2, paddingRight: spacing.md, borderLeftWidth: 0, borderColor: colors.hairline },
});
