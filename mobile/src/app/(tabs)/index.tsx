import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { router } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { insightsApi, moodApi } from '@/api/endpoints';
import type { Dashboard } from '@/api/types';
import { WeekStrip } from '@/components/charts/Charts';
import { DayArc } from '@/components/charts/DayArc';
import { Button, ErrorState, FadeIn, Group, IconButton, LoadingState, PillLink, Row, Section, Text } from '@/components/ui';
import { qk } from '@/state/queryClient';
import { colors, spacing } from '@/theme/tokens';
import { duration, longDate, parseDay, REMINDER_KIND, time, weekdayShort } from '@/utils/format';

export default function Today() {
  const q = useQuery({ queryKey: qk.dashboard, queryFn: insightsApi.dashboard });
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor={colors.action} colors={[colors.action]} />}
      >
        {q.isPending ? <LoadingState lines={3} /> : q.isError ? <ErrorState error={q.error} onRetry={q.refetch} /> : <TodayContent d={q.data} />}
      </ScrollView>
    </SafeAreaView>
  );
}

/** One calm sentence describing the day so far. Descriptive only, never an interpretation. */
function daySentence(d: Dashboard): string {
  const hidden = new Set(d.hidden_metrics);
  const parts: string[] = [];
  const n = d.checkins_today.length;
  const last = d.checkins_today[0];
  if (!n) parts.push("Pas encore de check-in aujourd'hui. Il n'y a pas de bonne ou de mauvaise réponse.");
  else {
    const bits = [!hidden.has('mood') && `humeur ${last.mood}`, !hidden.has('energy') && last.energy != null && `énergie ${last.energy}`].filter(Boolean);
    parts.push(`${n === 1 ? 'Un check-in' : `${n} check-ins`} aujourd'hui${bits.length ? `, le dernier : ${bits.join(', ')}` : ''}.`);
  }
  const s = d.last_sleep;
  if (s && s.usual_minutes) {
    const diff = s.duration_minutes - s.usual_minutes;
    if (diff <= -45) parts.push('Ta dernière nuit a été plus courte que d’habitude.');
    else if (diff >= 45) parts.push('Ta dernière nuit a été plus longue que d’habitude.');
  }
  return parts.join(' ');
}

/** A day of the week opened in place: its check-ins on its own arc. */
function DayPanel({ date, today }: { date: string; today: string }) {
  const q = useQuery({ queryKey: [...qk.mood, 'day', date], queryFn: () => moodApi.list({ start: date, end: date, limit: 20 }) });
  const end = parseDay(date);
  end.setHours(23, 59, 0, 0);
  return (
    <FadeIn style={styles.dayPanel}>
      <Text variant="bodyStrong">{longDate(date).replace(/^./, (c) => c.toUpperCase())}</Text>
      {q.isPending ? (
        <LoadingState lines={0} />
      ) : q.data && q.data.items.length > 0 ? (
        date === today ? (
          // Today is already drawn on the main arc: list it instead of repeating the arc.
          <Text variant="small" muted>
            {[...q.data.items]
              .sort((a, b) => a.recorded_at.localeCompare(b.recorded_at))
              .map((c) => `${time(c.recorded_at)} · humeur ${c.mood}`)
              .join('   ')}
          </Text>
        ) : (
          <DayArc checkins={q.data.items} now={end} showNow={false} />
        )
      ) : (
        <Text variant="small" muted>
          Pas de check-in ce jour-là.
        </Text>
      )}
      <Pressable accessibilityRole="link" onPress={() => router.push('/history')} hitSlop={12} style={styles.panelLink}>
        <Text variant="small" color={colors.action}>
          Voir dans l’historique
        </Text>
      </Pressable>
    </FadeIn>
  );
}

function TodayContent({ d }: { d: Dashboard }) {
  const [day, setDay] = useState<string | null>(null);
  const hidden = new Set(d.hidden_metrics);
  const name = d.greeting.split(', ').slice(1).join(', ');
  const salutation = d.greeting.split(', ')[0];
  const reminder = d.upcoming_reminders[0];
  const s = d.last_sleep;

  return (
    <View>
      <View style={styles.top}>
        <View style={{ flex: 1 }}>
          <Text variant="small" muted>
            {longDate(d.today).replace(/^./, (c) => c.toUpperCase())}
          </Text>
          <Text variant="display" accessibilityRole="header">
            {salutation},{'\n'}
            {name}.
          </Text>
        </View>
        <View style={styles.topActions}>
          <IconButton icon="person-circle-outline" label="Réglages et compte" onPress={() => router.push('/settings')} color={colors.textMuted} />
          <PillLink label="Aide" icon="heart-outline" onPress={() => router.push('/crisis')} />
        </View>
      </View>

      <FadeIn style={{ marginTop: spacing.lg }}>
        <DayArc checkins={hidden.has('mood') ? [] : d.checkins_today} />
      </FadeIn>

      <Text style={styles.sentence}>{daySentence(d)}</Text>

      <Button label="Comment te sens-tu maintenant ?" onPress={() => router.push('/mood/new')} style={{ marginTop: spacing.lg }} />

      {!hidden.has('mood') && (
        <Section title="Cette semaine" action={{ label: 'Historique', onPress: () => router.push('/history') }}>
          <WeekStrip days={d.week} today={d.today} selected={day} onPressDay={(date) => setDay(day === date ? null : date)} />
          {day && <DayPanel date={day} today={d.today} />}
        </Section>
      )}

      <Group style={{ marginTop: spacing.xxl }}>
        {!hidden.has('sleep') && (
          <Row
            icon="moon-outline"
            title={s ? 'Dernière nuit' : 'Noter ma nuit'}
            figure={s ? duration(s.duration_minutes) : undefined}
            figureColor={colors.oliveText}
            subtitle={s ? `${time(s.bedtime)} → ${time(s.wake_time)}${s.usual_minutes ? ` · d’habitude ${duration(s.usual_minutes)}` : ''}` : 'Coucher, réveil : la durée est calculée pour toi.'}
            onPress={() => router.push(s ? '/sleep' : '/sleep/new')}
          />
        )}
        <Row
          icon="notifications-outline"
          title={reminder ? reminder.title : 'Aucun rappel prévu'}
          subtitle={reminder ? `${REMINDER_KIND[reminder.kind].label} · ${weekdayShort(reminder.next_at.slice(0, 10))} à ${time(reminder.next_at)}` : 'Ajoute un rappel doux, si tu le souhaites.'}
          onPress={() => router.push('/reminders')}
        />
        <Row
          icon="create-outline"
          title="Écrire dans mon journal"
          subtitle={d.journal.entries_last_7_days ? `${d.journal.entries_last_7_days} entrée${d.journal.entries_last_7_days > 1 ? 's' : ''} ces 7 jours` : 'Un espace privé, chiffré, sans pression.'}
          onPress={() => router.push('/journal/new')}
        />
        {d.wellness.recommended && (
          <Row
            icon="leaf-outline"
            title={`${d.wellness.recommended.title} · ${d.wellness.recommended.duration_minutes} min`}
            subtitle={d.wellness.recommended.reason}
            onPress={() => router.push(`/wellness/${d.wellness.recommended!.slug}`)}
            last
          />
        )}
      </Group>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.xl, paddingTop: spacing.md, paddingBottom: spacing.xxxl, width: '100%', maxWidth: 720, alignSelf: 'center' },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginRight: -spacing.sm },
  panelLink: { minHeight: 36, justifyContent: 'center', alignSelf: 'flex-start' },
  dayPanel: { marginTop: spacing.md, paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.hairline, gap: spacing.xs, marginBottom: -spacing.md },
  sentence: { marginTop: spacing.sm, color: colors.textMuted },
});
