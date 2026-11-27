import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { insightsApi } from '@/api/endpoints';
import type { AnalyticsOverview, Insight } from '@/api/types';
import { BarChart, LineChart, type Series } from '@/components/charts/LineChart';
import { Button, Card, EmptyState, ErrorState, FadeIn, LoadingState, Screen, Section, Segmented, Text } from '@/components/ui';
import { qk } from '@/state/queryClient';
import { colors, type MetricKey, spacing } from '@/theme/tokens';
import { dayMonth, duration, weekdayShort } from '@/utils/format';

const PERIODS = [
  { value: '14', label: '14 j' },
  { value: '30', label: '30 j' },
  { value: '90', label: '90 j' },
] as const;

const BASIS_LABELS: Record<string, string> = {
  paired_days: 'Jours avec sommeil et humeur',
  sleep_threshold_minutes: 'Seuil « nuit plus courte » (min)',
  average_short_sleep: 'Moyenne après nuits courtes',
  average_long_sleep: 'Moyenne après autres nuits',
  correlation: 'Corrélation (−1 à 1)',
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
};

export default function Insights() {
  const [days, setDays] = useState<'14' | '30' | '90'>('30');
  const q = useQuery({ queryKey: qk.analytics(Number(days)), queryFn: () => insightsApi.overview(Number(days)) });
  return (
    <Screen title="Analyse" subtitle="Tes tendances, à partir de tes propres données." refreshing={q.isRefetching} onRefresh={q.refetch}>
      <Segmented value={days} onChange={setDays} options={PERIODS.map((p) => ({ ...p }))} />
      {q.isPending ? <LoadingState lines={4} /> : q.isError ? <ErrorState error={q.error} onRetry={q.refetch} /> : <Overview data={q.data} />}
    </Screen>
  );
}

function Overview({ data }: { data: AnalyticsOverview }) {
  const hidden = new Set(data.hidden_metrics);
  const long = data.daily.length > 31;
  const labels = data.daily.map((d) => (long ? dayMonth(d.date) : data.daily.length <= 14 ? weekdayShort(d.date) : dayMonth(d.date).split(' ')[0]));
  const s = data.summary;

  if (s.days_with_mood === 0 && s.nights_with_sleep === 0) {
    return (
      <EmptyState
        icon="analytics-outline"
        title="Pas encore de données sur cette période"
        text="Les graphiques se construisent uniquement à partir de ce que tu enregistres."
        action={{ label: 'Faire un check-in', onPress: () => router.push('/mood/new') }}
      />
    );
  }

  const metric = (key: MetricKey, label: string): Series => ({
    key,
    label,
    color: colors.metric[key],
    values: data.daily.map((d) => (d[key as keyof typeof d] as number | null | undefined) ?? null),
    max: 10,
  });

  return (
    <View>
      <FadeIn>
        <Card tone="soft" style={{ marginTop: spacing.md }}>
          <Text variant="small" muted>
            {s.days_with_mood} jour{s.days_with_mood > 1 ? 's' : ''} avec humeur et {s.nights_with_sleep} nuit{s.nights_with_sleep > 1 ? 's' : ''} sur {s.days_in_period} jours. Ces
            observations décrivent tes données ; elles ne constituent pas un diagnostic.
          </Text>
        </Card>
      </FadeIn>

      <Section title="Observations">
        {data.insights.map((i, idx) => (
          <FadeIn key={i.id} delay={idx * 60}>
            <InsightCard insight={i} />
          </FadeIn>
        ))}
      </Section>

      {!hidden.has('mood') && (
        <Section title="Évolution de l'humeur">
          <Card>
            <SummaryLine label="Moyenne" s={s.mood} />
            <LineChart accessibilityLabel={`Humeur sur ${data.daily.length} jours, moyenne ${s.mood?.average ?? 'non disponible'}`} labels={labels} series={[metric('mood', 'Humeur')]} />
          </Card>
        </Section>
      )}

      {(!hidden.has('energy') || !hidden.has('stress') || !hidden.has('irritability')) && (
        <Section title="Énergie, stress, irritabilité">
          <Card>
            <LineChart
              accessibilityLabel="Énergie, stress et irritabilité par jour"
              labels={labels}
              series={[
                ...(!hidden.has('energy') ? [metric('energy', 'Énergie')] : []),
                ...(!hidden.has('stress') ? [metric('stress', 'Stress')] : []),
                ...(!hidden.has('irritability') ? [metric('irritability', 'Irritabilité')] : []),
              ]}
            />
          </Card>
        </Section>
      )}

      {!hidden.has('sleep') && (
        <Section title="Sommeil">
          <Card>
            <Text variant="small" muted>
              Durée moyenne : {duration(s.sleep?.average_minutes)} {s.sleep?.average_quality ? `· qualité ${s.sleep.average_quality}/5` : ''}
            </Text>
            <LineChart
              accessibilityLabel="Durée de sommeil par nuit, en heures"
              labels={labels}
              series={[{ key: 'sleep', label: 'Sommeil (h)', color: colors.metric.sleep, values: data.daily.map((d) => (d.sleep_minutes ? d.sleep_minutes / 60 : null)), max: 12 }]}
            />
          </Card>
        </Section>
      )}

      {!hidden.has('sleep') && !hidden.has('mood') && (
        <Section title="Humeur et sommeil">
          <Card>
            <Text variant="small" muted>
              Les deux courbes sont ramenées à la même hauteur pour comparer leurs mouvements. Évoluer ensemble ne veut pas dire que l'un cause l'autre.
            </Text>
            <LineChart
              accessibilityLabel="Comparaison de l'humeur et de la durée de sommeil"
              labels={labels}
              series={[metric('mood', 'Humeur (0–10)'), { key: 'sleep', label: 'Sommeil (0–12 h)', color: colors.metric.sleep, values: data.daily.map((d) => (d.sleep_minutes ? d.sleep_minutes / 60 : null)), max: 12 }]}
            />
          </Card>
        </Section>
      )}

      {!hidden.has('mood') && data.weekly.length > 1 && (
        <Section title="Semaine par semaine">
          <Card>
            <BarChart
              accessibilityLabel="Humeur moyenne par semaine"
              values={data.weekly.map((w) => (typeof w.mood === 'number' ? w.mood : null))}
              labels={data.weekly.map((w) => dayMonth(w.start))}
              max={10}
              color={colors.metric.mood}
              format={(v) => v.toFixed(1)}
            />
            <Text variant="small" muted>
              Humeur moyenne par semaine (jours avec au moins une observation).
            </Text>
          </Card>
        </Section>
      )}

      <Button label="Préparer un résumé pour un professionnel" variant="secondary" icon="document-text-outline" onPress={() => router.push('/reports')} style={{ marginTop: spacing.xl }} />
      <Text variant="small" muted center style={{ marginTop: spacing.md }}>
        Tu peux masquer certains indicateurs dans Plus → Préférences.
      </Text>
    </View>
  );
}

function SummaryLine({ label, s }: { label: string; s?: { average: number | null; min: number | null; max: number | null } }) {
  if (!s || s.average === null) return null;
  return (
    <Text variant="small" muted>
      {label} {s.average}/10 · de {s.min} à {s.max}
    </Text>
  );
}

function InsightCard({ insight }: { insight: Insight }) {
  const [open, setOpen] = useState(false);
  const basis = Object.entries(insight.basis).filter(([, v]) => v !== null && v !== undefined);
  return (
    <Card>
      <View style={styles.insightHead}>
        <Ionicons name={insight.id === 'not_enough_data' ? 'hourglass-outline' : 'sparkles-outline'} size={18} color={colors.primary} />
        <Text variant="bodyStrong" style={{ flex: 1 }}>
          {insight.title}
        </Text>
      </View>
      <Text>{insight.text}</Text>
      {insight.caution && (
        <Text variant="small" muted>
          {insight.caution}
        </Text>
      )}
      {basis.length > 0 && (
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen((o) => !o)} hitSlop={8} style={styles.basisToggle}>
          <Text variant="small" color={colors.primary}>
            {open ? 'Masquer les détails' : 'Sur quoi c’est basé ?'}
          </Text>
        </Pressable>
      )}
      {open &&
        basis.map(([k, v]) => (
          <View key={k} style={styles.basisRow}>
            <Text variant="small" muted>
              {BASIS_LABELS[k] ?? k}
            </Text>
            <Text variant="small">{String(v)}</Text>
          </View>
        ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  insightHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  basisToggle: { minHeight: 32, justifyContent: 'center' },
  basisRow: { flexDirection: 'row', justifyContent: 'space-between' },
});
