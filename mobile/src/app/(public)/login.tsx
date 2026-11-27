import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, Screen, Text, TextField, toast } from '@/components/ui';
import { useAuth } from '@/state/auth';
import { colors, spacing } from '@/theme/tokens';
import { validateEmail } from '@/utils/validation';

export default function Login() {
  const login = useAuth((s) => s.login);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    const e = validateEmail(email) ?? (!password ? 'Indique ton mot de passe.' : undefined);
    setError(e);
    if (e) return;
    setLoading(true);
    try {
      await login(email, password);
      router.replace('/');
    } catch (err) {
      setError((err as Error).message);
      toast.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen back title="Content·e de te revoir" subtitle="Connecte-toi à ton espace MoodBalance.">
      <View style={{ gap: spacing.lg }}>
        <TextField label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" />
        <TextField label="Mot de passe" value={password} onChangeText={setPassword} secure autoComplete="current-password" textContentType="password" onSubmitEditing={submit} error={error} />
        <Button label="Se connecter" onPress={submit} loading={loading} />
        <Button label="Mot de passe oublié ?" variant="ghost" onPress={() => router.push('/forgot-password')} />
        <Text variant="small" center color={colors.textMuted}>
          Pas encore de compte ?{' '}
          <Text variant="small" color={colors.primary} onPress={() => router.replace('/register')} accessibilityRole="link">
            Créer mon espace
          </Text>
        </Text>
      </View>
    </Screen>
  );
}
