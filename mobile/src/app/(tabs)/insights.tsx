import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { insightsApi } from '@/api/endpoints';
import type { AnalyticsOverview, Dimension, Insight } from '@/api/types';
import { BarChart, LineChart, UsualComparison, type Series } from '@/components/charts/Charts';
import { Button, Chip, EmptyState, ErrorState, FadeIn, Group, LoadingState, Note, Row, Screen, Section, Segmented, Text } from '@/components/ui';
import { qk } from '@/state/queryClient';
import { colors, spacing } from '@/theme/tokens';
import { dayMonth, DIMENSION_ORDER, DIMENSIONS, duration, weekdayShort } from '@/utils/format';

const PERIODS = [
  { value: '14', label: '14 jours' },
  { value: '30', label: '30 jours' },
  { value: '90', label: '90 jours' },
] as const;

const BASIS_LABELS: Record<string, string> = {
  paired_days: 'Jours avec sommeil et humeur',
  sleep_threshold_minutes: 'Seuil « nuit plus courte » (min)',
  average_short_sleep: 'Moyenne après les nuits courtes',
  average_long_sleep: 'Moyenne après les autres nuits',
  correlation: 'Corrélation (de −1 à 1)',
  days: 'Jours analysés',
  days_with_mood: 'Jours avec humeur',
  required: 'Jours nécessaires',
  std_dev: 'Écart-type',
  std_dev_minutes: 'Écart-type (min)',
  nights: 'Nuits analysées',
  occurrences: 'Occurrences',
  avg_with: 'Moyenne avec ce facteur',
  avg_without: 'Moyenne sans',
  factor: 'Facteur',
  difference: 'Différence',
  min: 'Minimum',
  max: 'Maximum',
  recent_days: 'Jours récents comparés',
  usual_days: 'Jours de référence',
  metrics: 'Indicateurs concernés',
};

type Key = 'mood' | Dimension;

export default function Insights() {
  const [days, setDays] = useState<'14' | '30' | '90'>('30');
  const q = useQuery({ queryKey: qk.analytics(Number(days)), queryFn: () => insightsApi.overview(Number(days)) });
  return (
    <Screen title="Analyse" subtitle="Tes tendances, à partir de tes propres données." refreshing={q.isRefetching} onRefresh={q.refetch}>
      <Segmented label="Période analysée" value={days} onChange={setDays} options={PERIODS.map((p) => ({ ...p }))} />
      {q.isPending ? <LoadingState lines={4} /> : q.isError ? <ErrorState error={q.error} onRetry={q.refetch} /> : <Overview data={q.data} />}
    </Screen>
  );
}

function Overview({ data }: { data: AnalyticsOverview }) {
  const hidden = new Set<string>(data.hidden_metrics);
  const available: Key[] = (['mood', ...DIMENSION_ORDER] as Key[]).filter((k) => !hidden.has(k) && data.daily.some((d) => d[k] != null));
  const [shown, setShown] = useState<Key[]>(available.slice(0, 2));
  const s = data.summary;
  const long = data.daily.length > 31;
  const labels = data.daily.map((d) => (data.daily.length <= 14 ? weekdayShort(d.date) : long ? dayMonth(d.date) : dayMonth(d.date).split(' ')[0]));

  if (s.days_with_mood === 0 && s.nights_with_sleep === 0) {
    return <EmptyState icon="analytics-outline" title="Pas encore de données sur cette période" text="Les graphiques se construisent uniquement à partir de ce que tu enregistres." action={{ label: 'Faire un check-in', onPress: () => router.push('/mood/new') }} />;
  }

  const toggle = (k: Key) => setShown((cur) => (cur.includes(k) ? cur.filter((x) => x !== k) : cur.length >= 3 ? [...cur.slice(1), k] : [...cur, k]));
  const label = (k: Key) => (k === 'mood' ? 'Humeur' : DIMENSIONS[k].label);
  const color = (k: Key) => (k === 'mood' ? colors.series.mood : DIMENSIONS[k].color);
  const series: Series[] = shown.filter((k) => available.includes(k)).map((k) => ({ key: k, label: label(k), color: color(k), values: data.daily.map((d) => d[k] ?? null), max: 10 }));
  const prev = data.previous_period;

  return (
    <View>
      <FadeIn style={{ marginTop: spacing.md }}>
        <Note>
          {`${s.days_with_mood} jour${s.days_with_mood > 1 ? 's' : ''} avec check-in et ${s.nights_with_sleep} nuit${s.nights_with_sleep > 1 ? 's' : ''} sur ${s.days_in_period} jours. Ces observations décrivent tes données : elles ne constituent pas un diagnostic.`}
        </Note>
      </FadeIn>

      <Section title="Par rapport à tes habitudes">
        {data.usual_comparison.enough_data ? (
          <>
            <UsualComparison rows={data.usual_comparison.rows} />
            <Text variant="small" muted>
              Les {data.usual_comparison.recent_days} derniers jours comparés aux {data.usual_comparison.usual_days} jours précédents. {data.usual_comparison.caution}
            </Text>
          </>
        ) : (
          <Text muted>Il faut au moins 4 jours récents et 10 jours plus anciens pour comparer à tes habitudes. Rien n’est conclu avant.</Text>
        )}
      </Section>

      <Section title="Observations">
        <Group>
          {data.insights.map((i, idx) => (
            <InsightItem key={i.id} insight={i} last={idx === data.insights.length - 1} />
          ))}
        </Group>
      </Section>

      {available.length > 0 && (
        <Section title="Évolution">
          <View style={styles.chips}>
            {available.map((k) => (
              <Chip key={k} label={label(k)} selected={shown.includes(k)} onPress={() => toggle(k)} />
            ))}
          </View>
          {series.length ? (
            <LineChart accessibilityLabel={`Évolution sur ${data.daily.length} jours : ${series.map((x) => x.label).join(', ')}, de 0 à 10`} labels={labels} series={series} />
          ) : (
            <Text muted>Choisis au moins une dimension à afficher (trois au maximum).</Text>
          )}
          {prev.days_with_mood > 0 && (
            <Group style={{ marginTop: spacing.md }}>
              {shown
                .filter((k) => s[k]?.average != null)
                .map((k, i, arr) => (
                  <Row key={k} title={label(k)} subtitle={`Période précédente : ${prev[k] ?? '—'}`} value={`${s[k]?.average}/10`} last={i === arr.length - 1} />
                ))}
            </Group>
          )}
        </Section>
      )}

      {!hidden.has('sleep') && s.nights_with_sleep > 0 && (
        <Section title="Sommeil" action={{ label: 'Détails', onPress: () => router.push('/sleep') }}>
          <Text variant="small" muted>
            Durée moyenne : {duration(s.sleep?.average_minutes)}
            {prev.sleep_minutes ? ` · période précédente : ${duration(prev.sleep_minutes)}` : ''}
          </Text>
          <LineChart
            accessibilityLabel="Durée de sommeil par nuit, en heures"
            labels={labels}
            series={[{ key: 'sleep', label: 'Sommeil (heures, de 0 à 12)', color: colors.series.sleep, values: data.daily.map((d) => (d.sleep_minutes ? d.sleep_minutes / 60 : null)), max: 12 }]}
          />
        </Section>
      )}

      {!hidden.has('mood') && data.weekly.length > 1 && (
        <Section title="Semaine par semaine">
          <BarChart
            accessibilityLabel="Humeur moyenne par semaine"
            values={data.weekly.map((w) => (typeof w.mood === 'number' ? w.mood : null))}
            labels={data.weekly.map((w) => dayMonth(w.start))}
            max={10}
            color={colors.series.mood}
            format={(v) => v.toFixed(1).replace('.', ',')}
          />
        </Section>
      )}

      <Button label="Préparer un résumé pour mon soignant" variant="secondary" icon="document-text-outline" onPress={() => router.push('/reports')} style={{ marginTop: spacing.xxl }} />
      <Text variant="small" muted center style={{ marginTop: spacing.md }}>
        Tu peux masquer des indicateurs dans Réglages → Préférences.
      </Text>
    </View>
  );
}

function InsightItem({ insight, last }: { insight: Insight; last: boolean }) {
  const [open, setOpen] = useState(false);
  const basis = Object.entries(insight.basis).filter(([, v]) => v !== null && v !== undefined);
  return (
    <View style={[styles.insight, !last && styles.insightLine]}>
      <Text variant="bodyStrong">{insight.title}</Text>
      <Text>{insight.text}</Text>
      {insight.caution && (
        <Text variant="small" muted>
          {insight.caution}
        </Text>
      )}
      {basis.length > 0 && (
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen((o) => !o)} hitSlop={8} style={styles.basisToggle}>
          <Text variant="small" color={colors.action}>
            {open ? 'Masquer les chiffres' : 'Sur quoi c’est basé ?'}
          </Text>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.action} />
        </Pressable>
      )}
      {open &&
        basis.map(([k, v]) => (
          <View key={k} style={styles.basisRow}>
            <Text variant="small" muted style={{ flex: 1 }}>
              {BASIS_LABELS[k] ?? k}
            </Text>
            <Text variant="small" tabular>
              {String(v)}
            </Text>
          </View>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.sm },
  insight: { gap: spacing.xs, paddingVertical: spacing.lg },
  insightLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.hairline },
  basisToggle: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 40 },
  basisRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
});
