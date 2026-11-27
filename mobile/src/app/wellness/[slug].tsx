import { useMutation, useQuery } from '@tanstack/react-query';
import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { wellnessApi } from '@/api/endpoints';
import type { Exercise } from '@/api/types';
import { Button, Card, ErrorState, LoadingState, Screen, Text, toast } from '@/components/ui';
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
  return (
    <Screen back title={exercise.title} subtitle={`${EXERCISE_CATEGORY[exercise.category].label} · ${exercise.duration_minutes} min`}>
      <Card tone="hero" style={styles.stage}>
        {phases ? (
          <View style={styles.circleWrap} accessible accessibilityLiveRegion="polite" accessibilityLabel={running && current ? `${current.label}, ${phaseLeft} secondes` : 'Respiration en pause'}>
            <Animated.View style={[styles.circle, { transform: [{ scale: reduced ? 0.8 : scale }] }]} />
            <View style={styles.circleText}>
              <Text variant="title" color={colors.textInverse}>
                {finished ? 'Bravo' : running && current ? current.label : 'Prêt·e ?'}
              </Text>
              {running && !finished && (
                <Text variant="metric" color={colors.textInverse}>
                  {phaseLeft}
                </Text>
              )}
            </View>
          </View>
        ) : (
          <View style={styles.circleWrap}>
            <Text variant="metric" color={colors.textInverse} accessibilityLabel={`${remaining} secondes restantes pour cette étape`}>
              {finished ? '✓' : `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`}
            </Text>
          </View>
        )}
        <Text color={colors.textInverseMuted} center accessibilityLiveRegion="polite">
          {finished ? 'Séance terminée. Prends un instant pour remarquer comment tu te sens.' : exercise.steps[step]?.text}
        </Text>
        <Text variant="caption" color={colors.textInverseMuted}>
          {finished ? '' : `ÉTAPE ${step + 1} / ${exercise.steps.length}`}
        </Text>
      </Card>

      {finished ? (
        <Button label="Revenir à la bibliothèque" onPress={() => router.back()} />
      ) : (
        <View style={{ gap: spacing.sm }}>
          <Button label={running ? 'Pause' : step === 0 && elapsed.current === 0 ? 'Commencer' : 'Reprendre'} icon={running ? 'pause' : 'play'} onPress={() => setRunning((r) => !r)} />
          <Button
            label="Étape suivante"
            variant="ghost"
            onPress={() => {
              setStep((s) => s + 1);
              setRemaining(exercise.steps[step + 1]?.seconds ?? 30);
            }}
          />
        </View>
      )}

      <Card>
        <Text variant="bodyStrong">À propos</Text>
        <Text muted>{exercise.description}</Text>
        {exercise.steps.map((s, i) => (
          <Text key={i} variant="small" color={i === step ? colors.primary : colors.textMuted}>
            {i + 1}. {s.text}
          </Text>
        ))}
        <Text variant="small" muted>
          Tu peux arrêter à tout moment. Si un exercice te met mal à l'aise, interromps-le simplement.
        </Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stage: { alignItems: 'center', paddingVertical: spacing.xxl, gap: spacing.lg },
  circleWrap: { width: 220, height: 220, alignItems: 'center', justifyContent: 'center' },
  circle: { position: 'absolute', width: 220, height: 220, borderRadius: 110, backgroundColor: 'rgba(139,127,209,0.55)' },
  circleText: { alignItems: 'center' },
});
