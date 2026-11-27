import { useMutation, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';

import { authApi, meApi } from '@/api/endpoints';
import { Button, Card, Group, Row, Screen, Section, Text, TextField, toast } from '@/components/ui';
import { useAuth } from '@/state/auth';
import { qk, queryClient } from '@/state/queryClient';
import { colors, spacing } from '@/theme/tokens';
import { dayMonth } from '@/utils/format';
import { passwordIssues } from '@/utils/validation';

export default function Profile() {
  const me = useQuery({ queryKey: qk.me, queryFn: meApi.get });
  const sessions = useQuery({ queryKey: qk.sessions, queryFn: meApi.sessions });
  const clearLocal = useAuth((s) => s.clearLocal);
  const [name, setName] = useState('');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [pwError, setPwError] = useState<string>();

  useEffect(() => {
    if (me.data) setName(me.data.display_name);
  }, [me.data]);

  const saveName = useMutation({
    mutationFn: () => meApi.update({ display_name: name.trim() }),
    onSuccess: (u) => {
      queryClient.setQueryData(qk.me, u);
      queryClient.invalidateQueries({ queryKey: qk.dashboard });
      toast.success('Profil mis à jour');
    },
    onError: toast.error,
  });
  const changePw = useMutation({
    mutationFn: () => authApi.changePassword(current, next),
    onSuccess: (r) => {
      setCurrent('');
      setNext('');
      queryClient.invalidateQueries({ queryKey: qk.sessions });
      toast.success(r.detail);
    },
    onError: (e) => setPwError((e as Error).message),
  });
  const revoke = useMutation({
    mutationFn: meApi.revokeSession,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: qk.sessions }),
    onError: toast.error,
  });
  const logoutAll = useMutation({ mutationFn: authApi.logoutAll, onSuccess: () => clearLocal(), onError: toast.error });

  return (
    <Screen back title="Profil & sécurité">
      <View style={{ gap: spacing.md }}>
        <TextField label="Prénom ou pseudo" value={name} onChangeText={setName} maxLength={80} />
        <Button label="Enregistrer" variant="secondary" compact disabled={!name.trim() || name === me.data?.display_name} loading={saveName.isPending} onPress={() => saveName.mutate()} />
        {me.data && (
          <Text variant="small" muted>
            Email : {me.data.email} · {me.data.email_verified ? 'vérifié' : 'non vérifié'}
          </Text>
        )}
        {me.data && !me.data.email_verified && (
          <Button label="Vérifier mon email" variant="quiet" compact onPress={() => router.push('/settings/verify-email')} />
        )}
      </View>
      <Section title="Mot de passe">
        <View style={{ gap: spacing.md }}>
          <TextField label="Mot de passe actuel" value={current} onChangeText={setCurrent} secure textContentType="password" />
          <TextField label="Nouveau mot de passe" value={next} onChangeText={setNext} secure textContentType="newPassword" error={pwError} hint="Les autres appareils seront déconnectés." />
          <Button
            label="Changer le mot de passe"
            variant="secondary"
            compact
            loading={changePw.isPending}
            disabled={!current || !next}
            onPress={() => {
              const issue = passwordIssues(next);
              setPwError(issue);
              if (!issue) changePw.mutate();
            }}
          />
        </View>
      </Section>
      <Section title="Appareils connectés">
        <Group>
          {sessions.data?.map((s) => (
            <Row
              key={s.id}
              icon={s.current ? 'phone-portrait' : 'phone-portrait-outline'}
              title={`${s.device_name ?? 'Appareil'}${s.current ? ' (cet appareil)' : ''}`}
              subtitle={`Connecté le ${dayMonth(s.created_at.slice(0, 10))}`}
              onPress={s.current ? undefined : () => Alert.alert('Déconnecter cet appareil ?', undefined, [{ text: 'Annuler', style: 'cancel' }, { text: 'Déconnecter', style: 'destructive', onPress: () => revoke.mutate(s.id) }])}
            />
          ))}
        </Group>
        <Button
          label="Déconnecter tous les appareils"
          variant="quiet"
          onPress={() => Alert.alert('Déconnecter tous les appareils ?', 'Y compris celui-ci.', [{ text: 'Annuler', style: 'cancel' }, { text: 'Tout déconnecter', style: 'destructive', onPress: () => logoutAll.mutate() }])}
        />
        <Text variant="small" color={colors.textMuted}>
          Une session inactive expire automatiquement après 30 jours.
        </Text>
      </Section>
    </Screen>
  );
}
