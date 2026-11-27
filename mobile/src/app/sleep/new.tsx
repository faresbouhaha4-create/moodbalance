import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useMutation, useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, View } from 'react-native';

import { sleepApi } from '@/api/endpoints';
import type { SleepInput } from '@/api/types';
import { Button, IconButton, LevelPicker, Screen, Section, Text, TextField, toast } from '@/components/ui';
import { invalidateTracking, qk, queryClient } from '@/state/queryClient';
import { colors, HIT, radii, spacing } from '@/theme/tokens';
import { duration, minutesBetween, time } from '@/utils/format';
import { normaliseNight } from '@/utils/sleep';

function defaultTimes() {
  const wake = new Date();
  wake.setHours(7, 0, 0, 0);
  if (wake > new Date()) wake.setTime(Date.now() - 5 * 60_000);
  const bed = new Date(wake);
  bed.setDate(bed.getDate() - 1);
  bed.setHours(23, 0, 0, 0);
  return { bed, wake };
}

function TimeField({ label, value, onChange }: { label: string; value: Date; onChange: (d: Date) => void }) {
  const [open, setOpen] = useState(false);
  const onPick = (_: DateTimePickerEvent, d?: Date) => {
    setOpen(Platform.OS === 'ios');
    if (d) onChange(d);
  };
  return (
    <View style={{ flex: 1, gap: spacing.xs }}>
      <Text variant="small" muted>
        {label}
      </Text>
      {Platform.OS === 'ios' ? (
        <DateTimePicker value={value} mode="time" onChange={onPick} accessibilityLabel={label} />
      ) : (
        <>
          <Pressable accessibilityRole="button" accessibilityLabel={`${label} : ${time(value)}. Modifier`} onPress={() => setOpen(true)} style={styles.timeBtn}>
            <Text variant="title">{time(value)}</Text>
          </Pressable>
          {open && <DateTimePicker value={value} mode="time" is24Hour onChange={onPick} />}
        </>
      )}
    </View>
  );
}

export default function SleepEntry() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editing = !!id;
  const existing = useQuery({ queryKey: [...qk.sleep, id], queryFn: () => sleepApi.get(id!), enabled: editing });
  const init = useMemo(defaultTimes, []);
  const [bed, setBed] = useState(init.bed);
  const [wake, setWake] = useState(init.wake);
  const [quality, setQuality] = useState<number | null>(null);
  const [awakenings, setAwakenings] = useState(0);
  const [comment, setComment] = useState('');

  useEffect(() => {
    const r = existing.data;
    if (!r) return;
    setBed(new Date(r.bedtime));
    setWake(new Date(r.wake_time));
    setQuality(r.quality ?? null);
    setAwakenings(r.awakenings);
    setComment(r.comment ?? '');
  }, [existing.data]);

  const bedtime = normaliseNight(bed, wake);
  const minutes = minutesBetween(bedtime, wake);
  const future = wake.getTime() > Date.now();

  const done = async (msg: string) => {
    await Promise.all([queryClient.invalidateQueries({ queryKey: qk.sleep }), invalidateTracking()]);
    toast.success(msg);
    router.back();
  };
  const save = useMutation({
    mutationFn: (body: SleepInput) => (editing ? sleepApi.update(id!, body) : sleepApi.create(body)),
    onSuccess: () => done(editing ? 'Nuit mise à jour' : 'Nuit enregistrée'),
    onError: toast.error,
  });
  const remove = useMutation({ mutationFn: () => sleepApi.remove(id!), onSuccess: () => done('Nuit supprimée'), onError: toast.error });

  return (
    <Screen
      back
      title={editing ? 'Modifier la nuit' : 'Ma nuit'}
      right={
        editing ? (
          <IconButton
            icon="trash-outline"
            label="Supprimer"
            color={colors.danger}
            onPress={() => Alert.alert('Supprimer cette nuit ?', 'Cette action est définitive.', [{ text: 'Annuler', style: 'cancel' }, { text: 'Supprimer', style: 'destructive', onPress: () => remove.mutate() }])}
          />
        ) : undefined
      }
      footer={
        <Button
          label={future ? "Le réveil ne peut pas être dans le futur" : 'Enregistrer'}
          disabled={future}
          loading={save.isPending}
          onPress={() => save.mutate({ bedtime: bedtime.toISOString(), wake_time: wake.toISOString(), quality, awakenings, comment: comment.trim() || null })}
        />
      }
    >
      <View style={styles.summary} accessible accessibilityLiveRegion="polite" accessibilityLabel={`Durée calculée : ${duration(minutes)}`}>
        <Text variant="figure" tabular>
          {duration(minutes)}
        </Text>
        <Text variant="small" muted>
          Durée calculée, de {time(bedtime)} à {time(wake)}
        </Text>
      </View>
      <View style={styles.times}>
        <TimeField label="Coucher" value={bed} onChange={setBed} />
        <TimeField label="Réveil" value={wake} onChange={setWake} />
      </View>
      <View style={{ gap: spacing.xl, marginTop: spacing.lg }}>
        <LevelPicker label="Qualité ressentie" value={quality} onChange={setQuality} min={1} max={5} color={colors.series.sleep} lowLabel="Très mauvaise" highLabel="Très bonne" optional />
        <View style={styles.counter}>
          <Text variant="bodyStrong" style={{ flex: 1 }}>
            Réveils dans la nuit
          </Text>
          <IconButton icon="remove-circle-outline" label="Un réveil de moins" onPress={() => setAwakenings((a) => Math.max(0, a - 1))} color={colors.action} />
          <Text variant="figureSmall" tabular accessibilityLabel={`${awakenings} réveils`} style={{ minWidth: 28, textAlign: 'center' }}>
            {awakenings}
          </Text>
          <IconButton icon="add-circle-outline" label="Un réveil de plus" onPress={() => setAwakenings((a) => Math.min(50, a + 1))} color={colors.action} />
        </View>
      </View>
      <Section title="Commentaire">
        <TextField label="Facultatif" value={comment} onChangeText={setComment} multiline maxLength={1000} placeholder="Rêves, bruit, ressenti au réveil…" />
      </Section>
      <Text variant="small" muted>
        Saisie manuelle. L’import depuis Apple Santé ou Health Connect n’est pas encore disponible.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  summary: { gap: 2, paddingVertical: spacing.md },
  times: { flexDirection: 'row', gap: spacing.lg },
  timeBtn: { minHeight: HIT + 8, borderRadius: radii.md, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.hairline, alignItems: 'center', justifyContent: 'center' },
  counter: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
