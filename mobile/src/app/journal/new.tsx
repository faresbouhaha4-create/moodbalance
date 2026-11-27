import { useMutation, useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';

import { journalApi, moodApi } from '@/api/endpoints';
import type { JournalInput } from '@/api/types';
import { Button, Card, Chip, ChipSelector, IconButton, LoadingState, Screen, Section, Text, TextField, toast } from '@/components/ui';
import { usePreferences } from '@/hooks/usePreferences';
import { invalidateTracking, qk, queryClient } from '@/state/queryClient';
import { colors, spacing } from '@/theme/tokens';
import { time, toDayISO } from '@/utils/format';

export default function JournalEditor() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editing = !!id;
  const existing = useQuery({ queryKey: [...qk.journal, id], queryFn: () => journalApi.get(id!), enabled: editing });
  const tags = useQuery({ queryKey: qk.tags, queryFn: journalApi.tags });
  const today = toDayISO(new Date());
  const todaysMoods = useQuery({ queryKey: [...qk.mood, 'today', today], queryFn: () => moodApi.list({ start: today, end: today, limit: 10 }) });
  const { emotions: emotionOptions } = usePreferences();

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [emotions, setEmotions] = useState<string[]>([]);
  const [moodId, setMoodId] = useState<string | null>(null);

  useEffect(() => {
    const e = existing.data;
    if (!e) return;
    setTitle(e.title ?? '');
    setContent(e.content);
    setSelectedTags(e.tags.map((t) => t.name));
    setEmotions(e.emotions);
    setMoodId(e.mood_entry_id ?? null);
  }, [existing.data]);

  const done = async (msg: string) => {
    await Promise.all([queryClient.invalidateQueries({ queryKey: qk.journal }), invalidateTracking()]);
    toast.success(msg);
    router.back();
  };
  const save = useMutation({
    mutationFn: (body: JournalInput) =>
      editing ? journalApi.update(id!, { ...body, unlink_mood: !body.mood_entry_id }) : journalApi.create(body),
    onSuccess: () => done(editing ? 'Entrée mise à jour' : 'Entrée enregistrée'),
    onError: toast.error,
  });
  const remove = useMutation({ mutationFn: () => journalApi.remove(id!), onSuccess: () => done('Entrée supprimée'), onError: toast.error });

  if (editing && existing.isPending)
    return (
      <Screen back title="Journal">
        <LoadingState />
      </Screen>
    );

  return (
    <Screen
      back
      title={editing ? 'Ton entrée' : 'Nouvelle entrée'}
      right={
        editing ? (
          <IconButton
            icon="trash-outline"
            label="Supprimer l'entrée"
            color={colors.danger}
            onPress={() => Alert.alert('Supprimer cette entrée ?', 'Elle sera définitivement effacée.', [{ text: 'Annuler', style: 'cancel' }, { text: 'Supprimer', style: 'destructive', onPress: () => remove.mutate() }])}
          />
        ) : undefined
      }
      footer={
        <Button
          label="Enregistrer"
          disabled={!content.trim()}
          loading={save.isPending}
          onPress={() => save.mutate({ title: title.trim() || null, content: content.trim(), tags: selectedTags, emotions, mood_entry_id: moodId })}
        />
      }
    >
      <TextField label="Titre (facultatif)" value={title} onChangeText={setTitle} maxLength={160} />
      <TextField label="Ce que tu as envie d'écrire" value={content} onChangeText={setContent} multiline maxLength={20000} placeholder="Il n'y a rien à réussir ici. Écris comme ça vient…" autoFocus={!editing} style={{ minHeight: 200 }} />
      <Section title="Tags">
        <ChipSelector options={tags.data?.map((t) => t.name) ?? []} selected={selectedTags} onChange={setSelectedTags} allowCustom customPlaceholder="Nouveau tag…" />
      </Section>
      <Section title="Émotions associées">
        <ChipSelector options={emotionOptions} selected={emotions} onChange={setEmotions} />
      </Section>
      {!!todaysMoods.data?.items.length && (
        <Section title="Relier à un check-in du jour">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {todaysMoods.data.items.map((m) => (
              <Chip key={m.id} label={`${time(m.recorded_at)} · humeur ${m.mood}`} selected={moodId === m.id} onPress={() => setMoodId(moodId === m.id ? null : m.id)} icon="link-outline" />
            ))}
          </View>
        </Section>
      )}
      <Card tone="soft" style={{ marginTop: spacing.lg }}>
        <Text variant="small" muted>
          🔒 Ton journal est chiffré sur nos serveurs et n'apparaît jamais dans les journaux techniques.
        </Text>
      </Card>
    </Screen>
  );
}
