import { useMutation, useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Platform, View } from 'react-native';

import { moodApi } from '@/api/endpoints';
import type { MoodEntryInput } from '@/api/types';
import { Button, Card, ChipSelector, IconButton, LevelPicker, LoadingState, Screen, Section, Text, TextField, toast } from '@/components/ui';
import { usePreferences } from '@/hooks/usePreferences';
import { invalidateTracking, qk, queryClient } from '@/state/queryClient';
import { colors, spacing } from '@/theme/tokens';
import { scaleLabel } from '@/utils/format';

export default function MoodCheckIn() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editing = !!id;
  const existing = useQuery({ queryKey: [...qk.mood, id], queryFn: () => moodApi.get(id!), enabled: editing });
  const { prefs, emotions: emotionOptions, factors: factorOptions, hidden } = usePreferences();

  const [mood, setMood] = useState<number | null>(null);
  const [energy, setEnergy] = useState<number | null>(null);
  const [irritability, setIrritability] = useState<number | null>(null);
  const [stress, setStress] = useState<number | null>(null);
  const [emotions, setEmotions] = useState<string[]>([]);
  const [factors, setFactors] = useState<string[]>([]);
  const [note, setNote] = useState('');

  useEffect(() => {
    const e = existing.data;
    if (!e) return;
    setMood(e.mood);
    setEnergy(e.energy ?? null);
    setIrritability(e.irritability ?? null);
    setStress(e.stress ?? null);
    setEmotions(e.emotions.map((x) => x.name));
    setFactors(e.factors);
    setNote(e.note ?? '');
  }, [existing.data]);

  const save = useMutation({
    mutationFn: (body: MoodEntryInput) => (editing ? moodApi.update(id!, body) : moodApi.create(body)),
    onSuccess: async () => {
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      await Promise.all([queryClient.invalidateQueries({ queryKey: qk.mood }), invalidateTracking()]);
      toast.success(editing ? 'Observation mise à jour' : 'Merci, c’est noté.');
      router.back();
    },
    onError: toast.error,
  });

  const remove = useMutation({
    mutationFn: () => moodApi.remove(id!),
    onSuccess: async () => {
      await Promise.all([queryClient.invalidateQueries({ queryKey: qk.mood }), invalidateTracking()]);
      toast.success('Observation supprimée');
      router.back();
    },
    onError: toast.error,
  });

  const confirmDelete = () =>
    Alert.alert('Supprimer cette observation ?', 'Cette action est définitive.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: () => remove.mutate() },
    ]);

  const labels = prefs?.mood_scale_labels;
  const submit = () =>
    mood !== null &&
    save.mutate({
      mood,
      energy,
      irritability,
      stress,
      factors,
      note: note.trim() || null,
      emotions: emotions.map((name) => ({ name })),
    });

  if (editing && existing.isPending) {
    return (
      <Screen back title="Observation">
        <LoadingState />
      </Screen>
    );
  }

  return (
    <Screen
      back
      title={editing ? 'Modifier' : 'Check-in'}
      subtitle="Note ce qui est là, maintenant."
      right={editing ? <IconButton icon="trash-outline" label="Supprimer" color={colors.danger} onPress={confirmDelete} /> : undefined}
      footer={<Button label={mood === null ? 'Choisis ton humeur pour continuer' : 'Enregistrer'} onPress={submit} loading={save.isPending} disabled={mood === null} />}
    >
      <Card style={{ gap: spacing.xl }}>
        <LevelPicker label="Humeur" value={mood} onChange={setMood} color={colors.metric.mood} lowLabel={scaleLabel(0, labels) ?? 'Très bas'} highLabel={scaleLabel(10, labels) ?? 'Très haut'} valueLabel={(v) => scaleLabel(v, labels)} />
        {!hidden.has('energy') && <LevelPicker label="Énergie" value={energy} onChange={setEnergy} color={colors.metric.energy} lowLabel="Très faible" highLabel="Très élevée" optional />}
        {!hidden.has('stress') && <LevelPicker label="Stress" value={stress} onChange={setStress} color={colors.metric.stress} lowLabel="Aucun" highLabel="Intense" optional />}
        {!hidden.has('irritability') && <LevelPicker label="Irritabilité" value={irritability} onChange={setIrritability} color={colors.metric.irritability} lowLabel="Aucune" highLabel="Intense" optional />}
      </Card>

      <Section title="Émotions présentes">
        <ChipSelector options={emotionOptions} selected={emotions} onChange={setEmotions} allowCustom customPlaceholder="Une autre émotion…" />
      </Section>

      <Section title="Facteurs ou événements">
        <ChipSelector options={factorOptions} selected={factors} onChange={setFactors} allowCustom customPlaceholder="Un autre facteur…" />
      </Section>

      <Section title="Une note ?">
        <TextField label="Note privée (facultatif)" value={note} onChangeText={setNote} multiline maxLength={2000} placeholder="Ce qui t'a traversé·e aujourd'hui…" />
        <View>
          <Text variant="small" muted>
            Tes notes sont chiffrées et ne sont visibles que par toi.
          </Text>
        </View>
      </Section>
    </Screen>
  );
}
