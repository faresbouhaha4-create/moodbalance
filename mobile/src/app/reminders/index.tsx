import DateTimePicker from '@react-native-community/datetimepicker';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, Modal, Platform, Pressable, StyleSheet, Switch, View } from 'react-native';

import { meApi, remindersApi } from '@/api/endpoints';
import type { Reminder, ReminderInput, ReminderKind } from '@/api/types';
import { Button, Card, Chip, EmptyState, ErrorState, LoadingState, Row, Screen, Section, Text, TextField, ToggleRow, toast } from '@/components/ui';
import { ensurePermission } from '@/services/notifications';
import { qk, queryClient } from '@/state/queryClient';
import { colors, HIT, radii, spacing } from '@/theme/tokens';
import { daysSummary, ISO_DAYS, REMINDER_KIND, toDayISO } from '@/utils/format';

const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: qk.reminders }), queryClient.invalidateQueries({ queryKey: qk.dashboard })]);

export default function Reminders() {
  const list = useQuery({ queryKey: qk.reminders, queryFn: remindersApi.list });
  const prefs = useQuery({ queryKey: qk.notificationPrefs, queryFn: meApi.notificationPrefs });
  const [editing, setEditing] = useState<Reminder | 'new' | null>(null);

  const updatePrefs = useMutation({
    mutationFn: meApi.updateNotificationPrefs,
    onSuccess: (p) => {
      queryClient.setQueryData(qk.notificationPrefs, p);
      refresh();
    },
    onError: toast.error,
  });
  const toggle = useMutation({ mutationFn: (r: Reminder) => remindersApi.update(r.id, { enabled: !r.enabled }), onSuccess: refresh, onError: toast.error });

  const pauseWeek = () => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    updatePrefs.mutate({ paused_until: toDayISO(d) });
  };
  const paused = prefs.data?.paused_until && prefs.data.paused_until >= toDayISO(new Date());

  return (
    <Screen back title="Rappels" subtitle="Des rappels doux, jamais culpabilisants. Tu gardes la main." right={<Button label="Ajouter" icon="add" compact onPress={() => setEditing('new')} />}>
      {prefs.data && (
        <Card>
          <ToggleRow
            label="Notifications MoodBalance"
            description="Désactive-les à tout moment, sans perdre tes rappels."
            value={prefs.data.enabled}
            onChange={async (v) => {
              if (v && !(await ensurePermission(true))) toast.error("Les notifications sont bloquées dans les réglages de ton téléphone.");
              updatePrefs.mutate({ enabled: v });
            }}
          />
          {prefs.data.enabled &&
            (paused ? (
              <Row icon="pause-circle-outline" title={`En pause jusqu'au ${prefs.data.paused_until}`} subtitle="Toucher pour reprendre maintenant" onPress={() => updatePrefs.mutate({ clear_pause: true })} />
            ) : (
              <Row icon="pause-outline" title="Faire une pause d'une semaine" subtitle="Aucun rappel pendant 7 jours" onPress={pauseWeek} />
            ))}
        </Card>
      )}
      {list.isPending ? (
        <LoadingState />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={list.refetch} />
      ) : list.data.length === 0 ? (
        <EmptyState icon="notifications-outline" title="Aucun rappel" text="Choisis un moment de la journée où un petit rappel pourrait t'aider." action={{ label: 'Créer un rappel', onPress: () => setEditing('new') }} />
      ) : (
        <Section title="Mes rappels">
          {list.data.map((r) => (
            <Card key={r.id} onPress={() => setEditing(r)} accessibilityLabel={`${r.title}, ${r.time_of_day.slice(0, 5)}, ${daysSummary(r.days_of_week)}. Modifier`}>
              <View style={styles.reminderRow}>
                <View style={{ flex: 1 }}>
                  <Text variant="caption" color={colors.primary}>
                    {REMINDER_KIND[r.kind].label.toUpperCase()}
                  </Text>
                  <Text variant="heading">
                    {r.time_of_day.slice(0, 5)} · {r.title}
                  </Text>
                  <Text variant="small" muted>
                    {daysSummary(r.days_of_week)}
                    {r.paused_until && r.paused_until >= toDayISO(new Date()) ? ` · en pause jusqu'au ${r.paused_until}` : ''}
                  </Text>
                </View>
                <Switch accessibilityLabel={`Activer ${r.title}`} value={r.enabled} onValueChange={() => toggle.mutate(r)} trackColor={{ true: colors.primary, false: colors.border }} thumbColor={colors.surface} />
              </View>
            </Card>
          ))}
        </Section>
      )}
      {editing && <ReminderEditor reminder={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </Screen>
  );
}

function ReminderEditor({ reminder, onClose }: { reminder: Reminder | null; onClose: () => void }) {
  const templates = useQuery({ queryKey: ['reminder-templates'], queryFn: remindersApi.templates, staleTime: Infinity });
  const [kind, setKind] = useState<ReminderKind>(reminder?.kind ?? 'mood_checkin');
  const [title, setTitle] = useState(reminder?.title ?? '');
  const [message, setMessage] = useState(reminder?.message ?? '');
  const [days, setDays] = useState<number[]>(reminder?.days_of_week ?? [1, 2, 3, 4, 5, 6, 7]);
  const [at, setAt] = useState(() => {
    const d = new Date();
    const [h, m] = (reminder?.time_of_day ?? '20:00').split(':').map(Number);
    d.setHours(h, m, 0, 0);
    return d;
  });
  const [showPicker, setShowPicker] = useState(Platform.OS === 'ios');

  const tpl = templates.data?.[kind];
  const save = useMutation({
    mutationFn: async () => {
      await ensurePermission(true);
      const body: ReminderInput = {
        kind,
        title: title.trim() || tpl?.title || REMINDER_KIND[kind].label,
        message: message.trim() || tpl?.message || null,
        time_of_day: `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`,
        days_of_week: days,
        enabled: reminder?.enabled ?? true,
      };
      return reminder ? remindersApi.update(reminder.id, body) : remindersApi.create(body);
    },
    onSuccess: async () => {
      await refresh();
      toast.success('Rappel enregistré');
      onClose();
    },
    onError: toast.error,
  });
  const remove = useMutation({
    mutationFn: () => remindersApi.remove(reminder!.id),
    onSuccess: async () => {
      await refresh();
      toast.success('Rappel supprimé');
      onClose();
    },
    onError: toast.error,
  });

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <Screen
        title={reminder ? 'Modifier le rappel' : 'Nouveau rappel'}
        right={<Button label="Fermer" variant="ghost" compact onPress={onClose} />}
        footer={<Button label="Enregistrer" disabled={!days.length} loading={save.isPending} onPress={() => save.mutate()} />}
      >
        <Text variant="bodyStrong">Type</Text>
        <View style={styles.wrap}>
          {(Object.keys(REMINDER_KIND) as ReminderKind[]).map((k) => (
            <Chip key={k} label={REMINDER_KIND[k].label} icon={REMINDER_KIND[k].icon} selected={kind === k} onPress={() => setKind(k)} />
          ))}
        </View>
        <Text variant="bodyStrong">Heure</Text>
        {Platform.OS !== 'ios' && (
          <Pressable accessibilityRole="button" accessibilityLabel={`Heure ${at.getHours()} heures ${at.getMinutes()}. Modifier`} onPress={() => setShowPicker(true)} style={styles.timeBtn}>
            <Text variant="title">{`${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`}</Text>
          </Pressable>
        )}
        {showPicker && (
          <DateTimePicker
            value={at}
            mode="time"
            is24Hour
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onChange={(_, d) => {
              setShowPicker(Platform.OS === 'ios');
              if (d) setAt(d);
            }}
          />
        )}
        <Text variant="bodyStrong">Jours</Text>
        <View style={styles.days}>
          {ISO_DAYS.map((d) => {
            const on = days.includes(d.iso);
            return (
              <Pressable
                key={d.iso}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={d.label}
                onPress={() => setDays(on ? days.filter((x) => x !== d.iso) : [...days, d.iso].sort())}
                style={[styles.day, on && { backgroundColor: colors.primary }]}
              >
                <Text variant="bodyStrong" color={on ? colors.textInverse : colors.text}>
                  {d.short}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <TextField label="Titre" value={title} onChangeText={setTitle} placeholder={tpl?.title} maxLength={80} />
        <TextField label="Message" value={message} onChangeText={setMessage} placeholder={tpl?.message} maxLength={200} hint="Un ton doux et sans pression est utilisé par défaut." />
        {reminder && (
          <Button
            label="Supprimer ce rappel"
            variant="danger"
            loading={remove.isPending}
            onPress={() => Alert.alert('Supprimer ce rappel ?', undefined, [{ text: 'Annuler', style: 'cancel' }, { text: 'Supprimer', style: 'destructive', onPress: () => remove.mutate() }])}
            style={{ marginTop: spacing.lg }}
          />
        )}
      </Screen>
    </Modal>
  );
}

const styles = StyleSheet.create({
  reminderRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { width: HIT - 4, height: HIT - 4, borderRadius: radii.pill, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  timeBtn: { minHeight: HIT + 8, borderRadius: radii.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
});
