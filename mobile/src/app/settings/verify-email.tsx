import { useMutation, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { authApi, meApi } from '@/api/endpoints';
import { Button, Card, Screen, Text, TextField, toast } from '@/components/ui';
import { qk, queryClient } from '@/state/queryClient';
import { spacing } from '@/theme/tokens';

const RESEND_DELAY = 60;

export default function VerifyEmail() {
  const me = useQuery({ queryKey: qk.me, queryFn: meApi.get });
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const resend = useMutation({
    mutationFn: authApi.requestEmailCode,
    onSuccess: (r) => {
      setCooldown(RESEND_DELAY);
      toast.success(r.detail);
    },
    onError: toast.error,
  });

  const confirm = useMutation({
    mutationFn: () => authApi.confirmEmail(code),
    onSuccess: async (r) => {
      await queryClient.invalidateQueries({ queryKey: qk.me });
      toast.success(r.detail);
      router.back();
    },
    onError: (e) => setError((e as Error).message),
  });

  const submit = () => {
    if (!/^\d{6}$/.test(code)) {
      setError('Le code contient 6 chiffres.');
      return;
    }
    setError(undefined);
    confirm.mutate();
  };

  if (me.data?.email_verified) {
    return (
      <Screen back title="Email vérifié">
        <Card tone="soft">
          <Text>Ton adresse {me.data.email} est déjà vérifiée.</Text>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen back title="Vérifier ton email" subtitle={me.data ? `Un code à 6 chiffres a été envoyé à ${me.data.email}.` : undefined}>
      <View style={{ gap: spacing.lg }}>
        <TextField
          label="Code de vérification"
          value={code}
          onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          maxLength={6}
          error={error}
          onSubmitEditing={submit}
          hint="Le code est valable 30 minutes."
        />
        <Button label="Vérifier" onPress={submit} loading={confirm.isPending} disabled={code.length !== 6} />
        <Button
          label={cooldown > 0 ? `Renvoyer un code (${cooldown} s)` : 'Renvoyer un code'}
          variant="quiet"
          disabled={cooldown > 0}
          loading={resend.isPending}
          onPress={() => resend.mutate()}
        />
        <Text variant="small" muted>
          Pas de message ? Pense à regarder dans tes courriers indésirables.
        </Text>
      </View>
    </Screen>
  );
}
