import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { authApi } from '@/api/endpoints';
import { Button, Screen, TextField, toast } from '@/components/ui';
import { spacing } from '@/theme/tokens';
import { passwordIssues } from '@/utils/validation';

/** Reached from the email deep link moodbalance://reset-password?token=… or by typing the code. */
export default function ResetPassword() {
  const params = useLocalSearchParams<{ token?: string }>();
  const [token, setToken] = useState(params.token ?? '');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ token?: string; password?: string }>({});
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    const e = { token: token.trim().length < 20 ? 'Colle le code reçu par email.' : undefined, password: passwordIssues(password) };
    setErrors(e);
    if (e.token || e.password) return;
    setLoading(true);
    try {
      const res = await authApi.resetPassword(token.trim(), password);
      toast.success(res.detail);
      router.replace('/login');
    } catch (err) {
      toast.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen back title="Nouveau mot de passe">
      <View style={{ gap: spacing.lg }}>
        <TextField label="Code de réinitialisation" value={token} onChangeText={setToken} autoCapitalize="none" autoCorrect={false} error={errors.token} />
        <TextField label="Nouveau mot de passe" value={password} onChangeText={setPassword} secure textContentType="newPassword" error={errors.password} hint="10 caractères minimum, avec majuscules, minuscules et un chiffre." />
        <Button label="Mettre à jour" onPress={submit} loading={loading} />
      </View>
    </Screen>
  );
}
