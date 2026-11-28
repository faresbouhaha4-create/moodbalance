import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { ApiError } from '@/api/client';
import { assistantApi } from '@/api/endpoints';
import type { AssistantConversation, AssistantMessage } from '@/api/types';
import { MessageBubble } from '@/components/assistant/MessageBubble';
import { SafetyCard } from '@/components/assistant/SafetyCard';
import { TypingIndicator } from '@/components/assistant/TypingIndicator';
import { ErrorState, IconButton, LoadingState, Screen, Text, toast } from '@/components/ui';
import { STARTERS } from '@/content/assistant';
import { useCrisisResources } from '@/hooks/useCrisisResources';
import { queryClient, qk } from '@/state/queryClient';
import { colors, HIT, radii, spacing } from '@/theme/tokens';

const MAX = 4000;

export default function AssistantChat() {
  const { id, prompt } = useLocalSearchParams<{ id: string; prompt?: string }>();
  const conv = useQuery({ queryKey: qk.assistantConversation(id), queryFn: () => assistantApi.conversation(id) });
  const status = useQuery({ queryKey: qk.assistantStatus, queryFn: assistantApi.status, staleTime: 600_000 });
  const { data: resources } = useCrisisResources();
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const autoSent = useRef(false);

  const send = useMutation({
    mutationFn: (text: string) => assistantApi.send(id, text),
    onMutate: (text) => {
      setPending(text);
      setError(null);
    },
    onSuccess: (ex) => {
      queryClient.setQueryData<AssistantConversation>(qk.assistantConversation(id), (old) =>
        old ? { ...old, title: old.title ?? ex.user_message.content.slice(0, 60), messages: [...old.messages, ex.user_message, ex.reply] } : old,
      );
      queryClient.invalidateQueries({ queryKey: qk.assistantConversations });
    },
    onError: (e) => {
      // The message is saved server-side even when no reply could be produced.
      setError(e instanceof ApiError ? e.message : 'Pas de connexion. Ton message n’a peut-être pas été envoyé.');
      queryClient.invalidateQueries({ queryKey: qk.assistantConversation(id) });
    },
    onSettled: () => setPending(null),
  });

  const remove = useMutation({
    mutationFn: () => assistantApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.assistantConversations });
      toast.success('Conversation supprimée');
      router.back();
    },
    onError: toast.error,
  });

  function submit(text: string) {
    const t = text.trim();
    if (!t || send.isPending) return;
    setDraft('');
    send.mutate(t);
  }

  useEffect(() => {
    if (prompt && conv.data && conv.data.messages.length === 0 && !autoSent.current) {
      autoSent.current = true;
      submit(prompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prompt, conv.data]);

  function askDelete() {
    const message = 'La conversation et tous ses messages seront effacés définitivement.';
    if (Platform.OS === 'web') {
      if (window.confirm(`Supprimer cette conversation ?\n${message}`)) remove.mutate();
      return;
    }
    Alert.alert('Supprimer cette conversation ?', message, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: () => remove.mutate() },
    ]);
  }

  const messages: AssistantMessage[] = conv.data?.messages ?? [];
  const demo = status.data?.mode === 'demo';

  return (
    <Screen
      back
      scroll={false}
      right={<IconButton icon="trash-outline" label="Supprimer la conversation" onPress={askDelete} />}
      contentStyle={{ flex: 1 }}
      footer={
        <View style={{ gap: spacing.xs }}>
          <View style={styles.composer}>
            <TextInput
              accessibilityLabel="Ton message"
              placeholder="Écris ce que tu ressens…"
              placeholderTextColor={colors.textFaint}
              value={draft}
              onChangeText={setDraft}
              multiline
              maxLength={MAX}
              style={styles.input}
              onKeyPress={(e) => {
                // Web: Enter sends, Shift+Enter adds a line
                const ne = e.nativeEvent as unknown as { key: string; shiftKey?: boolean };
                if (Platform.OS === 'web' && ne.key === 'Enter' && !ne.shiftKey) {
                  (e as unknown as { preventDefault: () => void }).preventDefault();
                  submit(draft);
                }
              }}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Envoyer"
              accessibilityState={{ disabled: !draft.trim() || send.isPending }}
              disabled={!draft.trim() || send.isPending}
              onPress={() => submit(draft)}
              style={({ pressed }) => [styles.send, (!draft.trim() || send.isPending) && { opacity: 0.4 }, pressed && { backgroundColor: colors.actionPressed }]}
            >
              <Ionicons name="arrow-up" size={22} color={colors.onAction} />
            </Pressable>
          </View>
          <Text variant="caption" muted center>
            {demo ? 'Mode démo : réponses simulées, pas une IA.' : 'L’assistant peut se tromper et ne remplace pas un soignant.'}
          </Text>
        </View>
      }
    >
      <Text variant="title" numberOfLines={1}>
        {conv.data?.title ?? 'Nouvelle conversation'}
      </Text>

      {conv.isPending ? (
        <LoadingState lines={3} />
      ) : conv.isError ? (
        <ErrorState error={conv.error} onRetry={conv.refetch} />
      ) : (
        <ScrollView
          ref={scroll}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingVertical: spacing.md, gap: spacing.xs }}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
        >
          {messages.length === 0 && !pending && (
            <View style={{ gap: spacing.md, paddingVertical: spacing.lg }}>
              <Text muted>Je suis là pour t’écouter. Par quoi aimerais-tu commencer ?</Text>
              {STARTERS.map((s) => (
                <Pressable key={s} accessibilityRole="button" onPress={() => submit(s)} style={({ pressed }) => [styles.starter, pressed && { backgroundColor: colors.actionSoft }]}>
                  <Text variant="small">{`« ${s} »`}</Text>
                </Pressable>
              ))}
            </View>
          )}

          {messages.map((m) => (
            <View key={m.id}>
              <MessageBubble message={m} />
              {m.role === 'assistant' && m.safety_level !== 'none' && <SafetyCard level={m.safety_level} resources={resources} />}
            </View>
          ))}

          {pending && (
            <>
              <MessageBubble
                message={{ id: 'pending', role: 'user', content: pending, provider: null, model: null, safety_level: 'none', context_used: [], suggestions: [], created_at: new Date().toISOString() }}
              />
              <TypingIndicator label={demo ? 'Réponse simulée en préparation…' : 'L’assistant écrit…'} />
            </>
          )}

          {error && (
            <View accessibilityRole="alert" style={styles.error}>
              <Text variant="small" color={colors.danger}>
                {error}
              </Text>
            </View>
          )}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  input: {
    flex: 1,
    minHeight: HIT,
    maxHeight: 140,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.raised,
    color: colors.text,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    fontSize: 17,
  },
  send: { width: HIT, height: HIT, borderRadius: HIT / 2, backgroundColor: colors.action, alignItems: 'center', justifyContent: 'center' },
  starter: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.hairlineStrong, backgroundColor: colors.raised },
  error: { padding: spacing.md, borderRadius: radii.md, backgroundColor: colors.dangerSoft },
});
