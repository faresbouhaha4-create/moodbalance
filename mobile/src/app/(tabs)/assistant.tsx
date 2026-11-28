import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Alert, Platform, Pressable, StyleSheet, View } from 'react-native';

import { assistantApi } from '@/api/endpoints';
import { Button, ErrorState, Group, IconButton, LoadingState, Note, Screen, Section, Text, toast } from '@/components/ui';
import { STARTERS } from '@/content/assistant';
import { queryClient, qk } from '@/state/queryClient';
import { colors, radii, spacing } from '@/theme/tokens';

function when(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

function confirmDelete(onConfirm: () => void) {
  const message = 'La conversation et tous ses messages seront effacés définitivement.';
  if (Platform.OS === 'web') {
    if (window.confirm(`Supprimer cette conversation ?\n${message}`)) onConfirm();
    return;
  }
  Alert.alert('Supprimer cette conversation ?', message, [
    { text: 'Annuler', style: 'cancel' },
    { text: 'Supprimer', style: 'destructive', onPress: onConfirm },
  ]);
}

/** « Mon assistant » — a private place to talk, with conversations kept only for the user. */
export default function AssistantHome() {
  const status = useQuery({ queryKey: qk.assistantStatus, queryFn: assistantApi.status, staleTime: 600_000 });
  const list = useQuery({ queryKey: qk.assistantConversations, queryFn: assistantApi.conversations });

  const start = useMutation({
    mutationFn: () => assistantApi.create(),
    onSuccess: (conv, prompt?: string) => {
      queryClient.invalidateQueries({ queryKey: qk.assistantConversations });
      router.push({ pathname: '/assistant/[id]', params: prompt ? { id: conv.id, prompt } : { id: conv.id } });
    },
    onError: toast.error,
  });
  const remove = useMutation({
    mutationFn: (id: string) => assistantApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.assistantConversations });
      toast.success('Conversation supprimée');
    },
    onError: toast.error,
  });

  return (
    <Screen
      title="Mon assistant"
      subtitle="Un espace pour dire ce que tu traverses, à ton rythme."
      right={<IconButton icon="options-outline" label="Ce que l’assistant peut voir" onPress={() => router.push('/assistant/settings')} />}
      refreshing={list.isRefetching}
      onRefresh={list.refetch}
    >
      {status.data?.mode === 'demo' && (
        <View style={styles.demo} accessibilityRole="text">
          <Ionicons name="flask-outline" size={18} color={colors.ochreText} />
          <Text variant="small" color={colors.ochreText} style={{ flex: 1 }}>
            {status.data.disclaimer}
          </Text>
        </View>
      )}

      <View style={styles.intro}>
        {[
          ['ear-outline', 'Il t’écoute sans te juger et t’aide à mettre des mots sur ce que tu ressens.'],
          ['compass-outline', 'Il t’aide à prendre du recul et propose des pistes simples, ou un exercice apaisant.'],
          ['lock-closed-outline', 'Tes conversations sont chiffrées. Il ne voit tes données MoodBalance que si tu l’autorises.'],
          ['medkit-outline', 'Il ne pose pas de diagnostic et ne remplace pas ton médecin ou ton psychologue.'],
        ].map(([icon, line]) => (
          <View key={line} style={styles.introRow}>
            <Ionicons name={icon as keyof typeof Ionicons.glyphMap} size={20} color={colors.action} />
            <Text variant="small" style={{ flex: 1 }}>
              {line}
            </Text>
          </View>
        ))}
      </View>

      <Button label="Nouvelle conversation" icon="chatbubble-ellipses-outline" loading={start.isPending && !start.variables} onPress={() => start.mutate(undefined)} />

      <Section title="Pour commencer">
        <View style={styles.starters}>
          {STARTERS.map((s) => (
            <Pressable
              key={s}
              accessibilityRole="button"
              accessibilityLabel={`Commencer par : ${s}`}
              disabled={start.isPending}
              onPress={() => start.mutate(s)}
              style={({ pressed }) => [styles.starter, pressed && { backgroundColor: colors.actionSoft }]}
            >
              <Text variant="small">{`« ${s} »`}</Text>
            </Pressable>
          ))}
        </View>
      </Section>

      <Section title="Tes conversations">
        {list.isPending ? (
          <LoadingState lines={2} />
        ) : list.isError ? (
          <ErrorState error={list.error} onRetry={list.refetch} />
        ) : list.data.length === 0 ? (
          <Text muted>Aucune conversation pour l’instant. Tu peux en commencer une quand tu veux.</Text>
        ) : (
          <Group>
            {list.data.map((c, i) => (
              // Open and delete are two sibling controls (a button inside a button is invalid)
              <View key={c.id} style={[styles.item, i < list.data.length - 1 && styles.itemLine]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${c.title ?? 'Nouvelle conversation'}. ${when(c.last_message_at ?? c.created_at)}`}
                  onPress={() => router.push({ pathname: '/assistant/[id]', params: { id: c.id } })}
                  style={({ pressed }) => [styles.itemMain, pressed && { opacity: 0.7 }]}
                >
                  <Ionicons name="chatbubble-outline" size={20} color={colors.textMuted} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                      <Text variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                        {c.title ?? 'Nouvelle conversation'}
                      </Text>
                      <Text variant="caption" muted>
                        {when(c.last_message_at ?? c.created_at)}
                      </Text>
                    </View>
                    <Text variant="small" muted numberOfLines={2}>
                      {c.preview ?? 'Pas encore de message'}
                    </Text>
                  </View>
                </Pressable>
                <IconButton icon="trash-outline" label={`Supprimer « ${c.title ?? 'Nouvelle conversation'} »`} color={colors.textMuted} onPress={() => confirmDelete(() => remove.mutate(c.id))} />
              </View>
            ))}
          </Group>
        )}
      </Section>

      <View style={{ marginTop: spacing.xxl, gap: spacing.md }}>
        <Note icon="heart-outline">
          L’assistant n’est pas un service d’urgence. Si tu es en danger, utilise « Aide » : les numéros vérifiés de ton pays s’y trouvent.
        </Note>
        <Button label="Besoin d’aide maintenant" variant="quiet" icon="call-outline" onPress={() => router.push('/crisis')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  demo: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md, borderRadius: radii.md, backgroundColor: colors.ochreHalo, marginTop: spacing.sm },
  intro: { gap: spacing.md, paddingVertical: spacing.lg },
  introRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  starters: { gap: spacing.sm },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.md },
  itemLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.hairline },
  itemMain: { flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  starter: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.hairlineStrong, backgroundColor: colors.raised },
});
