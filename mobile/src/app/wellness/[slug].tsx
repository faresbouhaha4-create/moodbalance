import { useMutation, useQuery } from '@tanstack/react-query';
import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { wellnessApi } from '@/api/endpoints';
import type { Exercise } from '@/api/types';
import { Button, ErrorState, Group, LoadingState, Note, Row, Screen, Section, Text, toast } from '@/components/ui';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { invalidateTracking, qk, queryClient } from '@/state/queryClient';
import { colors, spacing } from '@/theme/tokens';
import { EXERCISE_CATEGORY } from '@/utils/format';

export default function ExerciseScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const q = useQuery({ queryKey: [...qk.exercises, slug], queryFn: () => wellnessApi.exercise(slug) });
  if (q.isPending)
    return (
      <Screen back>
        <LoadingState />
      </Screen>
    );
  if (q.isError)
    return (
      <Screen back>
        <ErrorState error={q.error} onRetry={q.refetch} />
      </Screen>
    );
  return <Player exercise={q.data} />;
}

type Phase = { label: string; seconds: number; scale: number };

function phasesOf(p: NonNullable<Exercise['breathing_pattern']>): Phase[] {
  return [
    { label: 'Inspire', seconds: p.inhale, scale: 1 },
    ...(p.hold ? [{ label: 'Retiens', seconds: p.hold, scale: 1 }] : []),
    { label: 'Expire', seconds: p.exhale, scale: 0.55 },
    ...(p.hold_after ? [{ label: 'Pause', seconds: p.hold_after, scale: 0.55 }] : []),
  ];
}

function Player({ exercise }: { exercise: Exercise }) {
  useKeepAwake();
  const reduced = useReducedMotion();
  const [running, setRunning] = useState(false);
  const [step, setStep] = useState(0);
  const [remaining, setRemaining] = useState(exercise.steps[0]?.seconds ?? 30);
  const [phase, setPhase] = useState(0);
  const [phaseLeft, setPhaseLeft] = useState(0);
  const elapsed = useRef(0);
  const scale = useRef(new Animated.Value(0.55)).current;
  const phases = exercise.breathing_pattern ? phasesOf(exercise.breathing_pattern) : null;
  const finished = step >= exercise.steps.length;

  const complete = useMutation({
    mutationFn: () => wellnessApi.complete(exercise.slug, elapsed.current),
    onSuccess: async () => {
      await Promise.all([queryClient.invalidateQueries({ queryKey: qk.exercises }), queryClient.invalidateQueries({ queryKey: qk.progress }), invalidateTracking()]);
    },
    onError: toast.error,
  });

  // Step timer
  useEffect(() => {
    if (!running || finished) return;
    const t = setInterval(() => {
      elapsed.current += 1;
      setRemaining((r) => Math.max(0, r - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [running, finished]);

  // Advance to the next step when the current one runs out
  useEffect(() => {
    if (!running || finished || remaining > 0) return;
    setStep((s) => s + 1);
    setRemaining(exercise.steps[step + 1]?.seconds ?? 30);
  }, [remaining, running, finished, step, exercise.steps]);

  // Breathing phases
  useEffect(() => {
    if (!running || finished || !phases) return;
    const p = phases[phase % phases.length];
    setPhaseLeft(p.seconds);
    if (!reduced) Animated.timing(scale, { toValue: p.scale, duration: p.seconds * 1000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }).start();
    const tick = setInterval(() => setPhaseLeft((s) => Math.max(0, s - 1)), 1000);
    const next = setTimeout(() => setPhase((i) => i + 1), p.seconds * 1000);
    return () => {
      clearInterval(tick);
      clearTimeout(next);
    };
  }, [running, finished, phase, phases, reduced, scale]);

  useEffect(() => {
    if (finished && running) {
      setRunning(false);
      complete.mutate();
    }
  }, [finished, running, complete]);

  const current = phases ? phases[phase % phases.length] : null;
  const clock = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
  return (
    <Screen back title={exercise.title} subtitle={`${EXERCISE_CATEGORY[exercise.category].label} · ${exercise.duration_minutes} min`}>
      <View style={styles.stage}>
        {phases ? (
          <View style={styles.circleWrap} accessible accessibilityLiveRegion="polite" accessibilityLabel={running && current ? `${current.label}, ${phaseLeft} secondes` : 'Respiration en pause'}>
            <View style={styles.halo} />
            <Animated.View style={[styles.circle, { transform: [{ scale: reduced ? 0.8 : scale }] }]} />
            <View style={styles.circleText}>
              <Text variant="title">{finished ? 'Terminé' : running && current ? current.label : 'Prêt·e ?'}</Text>
              {running && !finished && (
                <Text variant="figure" tabular>
                  {phaseLeft}
                </Text>
              )}
            </View>
          </View>
        ) : (
          <View style={styles.circleWrap}>
            <View style={styles.halo} />
            <Text variant="figure" tabular accessibilityLabel={finished ? 'Séance terminée' : `${remaining} secondes restantes pour cette étape`}>
              {finished ? 'Fin' : clock}
            </Text>
          </View>
        )}
        <Text center accessibilityLiveRegion="polite" style={{ maxWidth: 340 }}>
          {finished ? 'Séance terminée. Prends un instant pour remarquer comment tu te sens.' : exercise.steps[step]?.text}
        </Text>
        {!finished && (
          <Text variant="small" muted>
            Étape {step + 1} sur {exercise.steps.length}
          </Text>
        )}
      </View>

      {finished ? (
        <Button label="Revenir aux pratiques" onPress={() => router.back()} />
      ) : (
        <View style={{ gap: spacing.sm }}>
          <Button label={running ? 'Pause' : step === 0 && elapsed.current === 0 ? 'Commencer' : 'Reprendre'} icon={running ? 'pause' : 'play'} onPress={() => setRunning((r) => !r)} />
          <Button
            label="Étape suivante"
            variant="quiet"
            onPress={() => {
              setStep((s) => s + 1);
              setRemaining(exercise.steps[step + 1]?.seconds ?? 30);
            }}
          />
        </View>
      )}

      <Section title="Déroulé">
        <Text muted>{exercise.description}</Text>
        <Group style={{ marginTop: spacing.sm }}>
          {exercise.steps.map((st, i) => (
            <Row key={i} icon={i < step ? 'checkmark' : i === step && !finished ? 'ellipse' : 'ellipse-outline'} title={st.text} value={st.seconds ? `${st.seconds} s` : undefined} last={i === exercise.steps.length - 1} />
          ))}
        </Group>
        <Note>Tu peux arrêter à tout moment. Si une pratique te met mal à l’aise, interromps-la simplement.</Note>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stage: { alignItems: 'center', paddingVertical: spacing.xl, gap: spacing.lg },
  circleWrap: { width: 232, height: 232, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', width: 232, height: 232, borderRadius: 116, borderWidth: 1.5, borderColor: colors.hairlineStrong, borderStyle: 'dashed' },
  circle: { position: 'absolute', width: 216, height: 216, borderRadius: 108, backgroundColor: colors.ochreHalo },
  circleText: { alignItems: 'center' },
});
