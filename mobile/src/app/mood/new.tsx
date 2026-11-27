import { useMutation, useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Platform, View } from 'react-native';

import { moodApi } from '@/api/endpoints';
import type { Dimension, MoodEntryInput } from '@/api/types';
import { Button, ChipSelector, FadeIn, IconButton, LevelPicker, LoadingState, Note, Screen, Section, Text, TextField, toast } from '@/components/ui';
import { usePreferences } from '@/hooks/usePreferences';
import { invalidateTracking, qk, queryClient } from '@/state/queryClient';
import { colors, levelColor, spacing } from '@/theme/tokens';
import { DIMENSION_ORDER, DIMENSIONS, scaleLabel } from '@/utils/format';

type Levels = Partial<Record<Dimension, number | null>>;

export default function CheckIn() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editing = !!id;
  const existing = useQuery({ queryKey: [...qk.mood, id], queryFn: () => moodApi.get(id!), enabled: editing });
  const { prefs, emotions: emotionOptions, factors: factorOptions, hidden } = usePreferences();

  const [mood, setMood] = useState<number | null>(null);
  const [levels, setLevels] = useState<Levels>({});
  const [emotions, setEmotions] = useState<string[]>([]);
  const [factors, setFactors] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [details, setDetails] = useState(false);

  useEffect(() => {
    const e = existing.data;
    if (!e) return;
    setMood(e.mood);
    setLevels(Object.fromEntries(DIMENSION_ORDER.map((k) => [k, e[k] ?? null])));
    setEmotions(e.emotions.map((x) => x.name));
    setFactors(e.factors);
    setNote(e.note ?? '');
    const hasDetails = e.emotions.length > 0 || e.factors.length > 0 || !!e.note || DIMENSION_ORDER.some((k) => k !== 'energy' && e[k] != null);
    setDetails(hasDetails);
  }, [existing.data]);

  const showEnergy = !hidden.has('energy');
  const extraDims = (prefs?.checkin_dimensions ?? ['energy', 'stress', 'irritability']).filter((k) => k !== 'energy' && !hidden.has(k));
  const setLevel = (k: Dimension) => (v: number | null) => setLevels((l) => ({ ...l, [k]: v }));

  const save = useMutation({
    mutationFn: (body: MoodEntryInput) => (editing ? moodApi.update(id!, body) : moodApi.create(body)),
    onSuccess: async () => {
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      await Promise.all([queryClient.invalidateQueries({ queryKey: qk.mood }), invalidateTracking()]);
      toast.success(editing ? 'Check-in mis à jour' : 'Merci, c’est noté.');
      router.back();
    },
    onError: toast.error,
  });

  const remove = useMutation({
    mutationFn: () => moodApi.remove(id!),
    onSuccess: async () => {
      await Promise.all([queryClient.invalidateQueries({ queryKey: qk.mood }), invalidateTracking()]);
      toast.success('Check-in supprimé');
      router.back();
    },
    onError: toast.error,
  });

  const labels = prefs?.mood_scale_labels;
  const submit = () => {
    if (mood === null) return;
    const body: MoodEntryInput = {
      mood,
      factors,
      note: note.trim() || null,
      emotions: emotions.map((name) => ({ name })),
    };
    for (const k of DIMENSION_ORDER) body[k] = levels[k] ?? null;
    save.mutate(body);
  };

  if (editing && existing.isPending) {
    return (
      <Screen back title="Check-in">
        <LoadingState />
      </Screen>
    );
  }

  return (
    <Screen
      back
      title={editing ? 'Modifier le check-in' : 'Check-in'}
      subtitle={editing ? undefined : 'Un geste suffit. Le reste est facultatif.'}
      right={
        editing ? (
          <IconButton
            icon="trash-outline"
            label="Supprimer ce check-in"
            color={colors.danger}
            onPress={() =>
              Alert.alert('Supprimer ce check-in ?', 'Cette action est définitive.', [
                { text: 'Annuler', style: 'cancel' },
                { text: 'Supprimer', style: 'destructive', onPress: () => remove.mutate() },
              ])
            }
          />
        ) : undefined
      }
      footer={<Button label={mood === null ? 'Choisis ton humeur' : 'Enregistrer'} onPress={submit} loading={save.isPending} disabled={mood === null} />}
    >
      <View style={{ gap: spacing.xl, marginTop: spacing.sm }}>
        <View style={{ gap: spacing.sm }}>
          {mood !== null && <View style={{ height: 4, borderRadius: 2, backgroundColor: levelColor(mood) }} importantForAccessibility="no" />}
          <LevelPicker
            label="Humeur"
            value={mood}
            onChange={setMood}
            color={colors.series.mood}
            lowLabel={scaleLabel(0, labels) ?? 'Très bas'}
            highLabel={scaleLabel(10, labels) ?? 'Très haut'}
            valueLabel={(v) => scaleLabel(v, labels)}
          />
        </View>
        {showEnergy && (
          <LevelPicker label={DIMENSIONS.energy.label} value={levels.energy ?? null} onChange={setLevel('energy')} color={DIMENSIONS.energy.color} lowLabel={DIMENSIONS.energy.low} highLabel={DIMENSIONS.energy.high} optional />
        )}
      </View>

      {!details ? (
        <View style={{ gap: spacing.md, marginTop: spacing.xl }}>
          <Button label="Ajouter des détails" variant="secondary" icon="add" onPress={() => setDetails(true)} accessibilityHint="Autres dimensions, émotions, facteurs et note" />
          <Text variant="small" muted center>
            Tu peux t’arrêter à l’humeur : c’est déjà utile.
          </Text>
        </View>
      ) : (
        <FadeIn>
          {extraDims.length > 0 && (
            <Section title="Autres dimensions" action={{ label: 'Choisir', onPress: () => router.push('/settings/preferences') }}>
              <View style={{ gap: spacing.xl }}>
                {extraDims.map((k) => (
                  <LevelPicker key={k} label={DIMENSIONS[k].label} value={levels[k] ?? null} onChange={setLevel(k)} color={DIMENSIONS[k].color} lowLabel={DIMENSIONS[k].low} highLabel={DIMENSIONS[k].high} optional />
                ))}
              </View>
            </Section>
          )}
          <Section title="Émotions présentes">
            <ChipSelector options={emotionOptions} selected={emotions} onChange={setEmotions} allowCustom customPlaceholder="Une autre émotion…" />
          </Section>
          <Section title="Ce qui a pu jouer">
            <ChipSelector options={factorOptions} selected={factors} onChange={setFactors} allowCustom customPlaceholder="Un autre facteur…" />
          </Section>
          <Section title="Une note">
            <TextField label="Note privée (facultatif)" value={note} onChangeText={setNote} multiline maxLength={2000} placeholder="Ce qui t'a traversé·e…" />
            <Note icon="lock-closed-outline">Tes notes sont chiffrées et visibles par toi seul·e.</Note>
          </Section>
        </FadeIn>
      )}
    </Screen>
  );
}
