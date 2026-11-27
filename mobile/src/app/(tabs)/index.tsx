import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { insightsApi } from '@/api/endpoints';
import type { Dashboard } from '@/api/types';
import { LineChart } from '@/components/charts/LineChart';
import { Button, Card, EmptyState, ErrorState, FadeIn, LoadingState, Row, Screen, Section, Text } from '@/components/ui';
import { qk } from '@/state/queryClient';
import { colors, spacing } from '@/theme/tokens';
import { duration, EXERCISE_CATEGORY, longDate, REMINDER_KIND, time, weekdayShort } from '@/utils/format';

export default function Home() {
  const q = useQuery({ queryKey: qk.dashboard, queryFn: insightsApi.dashboard });
  return (
    <Screen refreshing={q.isRefetching} onRefresh={q.refetch}>
      {q.isPending ? <LoadingState lines={4} /> : q.isError ? <ErrorState error={q.error} onRetry={q.refetch} /> : <HomeContent d={q.data} />}
    </Screen>
  );
}

function HomeContent({ d }: { d: Dashboard }) {
  const hidden = new Set(d.hidden_metrics);
  const latest = d.checkins_today[0];
  const hasWeek = d.week.some((p) => p.entries > 0);

  return (
    <View>
      <FadeIn>
        <Text variant="caption" muted>
          {longDate(d.today).toUpperCase()}
        </Text>
        <Text variant="display">{d.greeting}</Text>
      </FadeIn>

      {/* 1–2. Daily check-in */}
      <FadeIn delay={60} style={{ marginTop: spacing.xl }}>
        <Card tone="hero" style={{ padding: spacing.xl, gap: spacing.md }}>
          <Text variant="caption" color="#B7AEE8">
            CHECK-IN DU JOUR
          </Text>
          {latest ? (
            <>
              <Text variant="title" color={colors.textInverse}>
                {d.checkins_today.length === 1 ? '1 observation aujourd’hui' : `${d.checkins_today.length} observations aujourd’hui`}
              </Text>
              <View style={styles.heroStats}>
                {!hidden.has('mood') && <HeroStat label="Humeur" value={latest.mood} />}
                {!hidden.has('energy') && latest.energy !== null && <HeroStat label="Énergie" value={latest.energy} />}
                {!hidden.has('stress') && latest.stress !== null && <HeroStat label="Stress" value={latest.stress} />}
              </View>
              <Text variant="small" color={colors.textInverseMuted}>
                Dernière à {time(latest.recorded_at)}. Tu peux en ajouter une autre si ton ressenti change.
              </Text>
            </>
          ) : (
            <>
              <Text variant="title" color={colors.textInverse}>
                Comment te sens-tu en ce moment ?
              </Text>
              <Text variant="small" color={colors.textInverseMuted}>
                Quelques secondes suffisent. Il n'y a pas de bonne ou de mauvaise réponse.
              </Text>
            </>
          )}
          <Button label={latest ? 'Nouvelle observation' : 'Faire mon check-in'} variant="inverse" icon="add" onPress={() => router.push('/mood/new')} />
        </Card>
      </FadeIn>

      {/* 3. Sleep */}
      {!hidden.has('sleep') && (
        <Section title="Sommeil" action={{ label: 'Historique', onPress: () => router.push('/track') }}>
          <Card onPress={() => router.push('/sleep/new')} accessibilityLabel="Enregistrer ma nuit">
            {d.last_sleep ? (
              <View style={styles.rowBetween}>
                <View>
                  <Text variant="metric" color={colors.metric.sleep}>
                    {duration(d.last_sleep.duration_minutes)}
                  </Text>
                  <Text variant="small" muted>
                    Nuit du {longDate(d.last_sleep.sleep_date)}
                    {d.last_sleep.quality ? ` · qualité ${d.last_sleep.quality}/5` : ''}
                    {` · ${d.last_sleep.awakenings} réveil${d.last_sleep.awakenings > 1 ? 's' : ''}`}
                  </Text>
                </View>
                <Ionicons name="add-circle" size={32} color={colors.metric.sleep} />
              </View>
            ) : (
              <Row icon="moon-outline" title="Enregistrer ma nuit" subtitle="Heure du coucher, réveil et ressenti." />
            )}
          </Card>
        </Section>
      )}

      {/* 4. Week */}
      {!hidden.has('mood') && (
        <Section title="Ta semaine" action={{ label: 'Analyse', onPress: () => router.push('/insights') }}>
          <Card>
            {hasWeek ? (
              <LineChart
                accessibilityLabel="Humeur moyenne des 7 derniers jours"
                labels={d.week.map((p) => weekdayShort(p.date))}
                series={[
                  { key: 'mood', label: 'Humeur', color: colors.metric.mood, values: d.week.map((p) => p.mood ?? null), max: 10 },
                  ...(!hidden.has('energy') ? [{ key: 'energy', label: 'Énergie', color: colors.metric.energy, values: d.week.map((p) => p.energy ?? null), max: 10 }] : []),
                ]}
                height={150}
              />
            ) : (
              <EmptyState icon="sparkles-outline" title="Ta semaine apparaîtra ici" text="Après quelques check-ins, tu verras l'évolution de ton humeur et de ton énergie." />
            )}
          </Card>
        </Section>
      )}

      {/* 5. Journal */}
      <Section title="Journal">
        <Card tone="soft" onPress={() => router.push('/journal/new')} accessibilityLabel="Écrire dans mon journal">
          <Row
            icon="create-outline"
            title="Écrire quelques lignes"
            subtitle={
              d.journal.entries_last_7_days
                ? `${d.journal.entries_last_7_days} entrée${d.journal.entries_last_7_days > 1 ? 's' : ''} cette semaine`
                : 'Un espace privé, sans pression.'
            }
          />
        </Card>
      </Section>

      {/* 6. Wellness */}
      {d.wellness.recommended && (
        <Section title="Pour toi, si tu veux" action={{ label: 'Bibliothèque', onPress: () => router.push('/wellness') }}>
          <Card onPress={() => router.push(`/wellness/${d.wellness.recommended!.slug}`)} accessibilityLabel={`Exercice : ${d.wellness.recommended.title}`}>
            <Row
              icon={EXERCISE_CATEGORY[d.wellness.recommended.category].icon}
              title={d.wellness.recommended.title}
              subtitle={`${EXERCISE_CATEGORY[d.wellness.recommended.category].label} · ${d.wellness.recommended.duration_minutes} min`}
            />
            <Text variant="small" muted>
              {d.wellness.recommended.reason}
            </Text>
          </Card>
        </Section>
      )}

      {/* 7. Reminders */}
      <Section title="Prochains rappels" action={{ label: 'Gérer', onPress: () => router.push('/reminders') }}>
        <Card>
          {d.upcoming_reminders.length ? (
            d.upcoming_reminders.map((r) => (
              <Row key={r.id} icon={REMINDER_KIND[r.kind].icon} title={r.title} subtitle={`${weekdayShort(r.next_at.slice(0, 10))} à ${time(r.next_at)}`} />
            ))
          ) : (
            <Row icon="notifications-outline" title="Aucun rappel prévu" subtitle="Ajoute un rappel doux, si tu le souhaites." onPress={() => router.push('/reminders')} />
          )}
        </Card>
      </Section>

      <Card tone="soft" style={{ marginTop: spacing.xl }} onPress={() => router.push('/support')} accessibilityLabel="Besoin d'aide maintenant">
        <Row icon="heart-outline" title="Besoin d'aide maintenant ?" subtitle="Ressources d'urgence et de soutien." />
      </Card>
    </View>
  );
}

function HeroStat({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.heroStat} accessible accessibilityLabel={`${label} ${value} sur 10`}>
      <Text variant="metric" color={colors.textInverse}>
        {value}
      </Text>
      <Text variant="caption" color={colors.textInverseMuted}>
        {label.toUpperCase()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  heroStats: { flexDirection: 'row', gap: spacing.xl },
  heroStat: { gap: 2 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
