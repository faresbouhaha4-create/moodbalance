import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { authApi } from '@/api/endpoints';
import { Button, Card, Screen, Text, TextField, toast } from '@/components/ui';
import { spacing } from '@/theme/tokens';
import { validateEmail } from '@/utils/validation';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    const e = validateEmail(email);
    setError(e);
    if (e) return;
    setLoading(true);
    try {
      const res = await authApi.forgotPassword(email.trim());
      setSent(res.detail);
    } catch (err) {
      toast.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen back title="Mot de passe oublié" subtitle="Nous t'enverrons un lien et un code de réinitialisation.">
      <View style={{ gap: spacing.lg }}>
        {sent ? (
          <>
            <Card tone="soft">
              <Text>{sent}</Text>
            </Card>
            <Button label="J'ai reçu un code" onPress={() => router.push('/reset-password')} />
          </>
        ) : (
          <>
            <TextField label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" error={error} onSubmitEditing={submit} />
            <Button label="Envoyer" onPress={submit} loading={loading} />
          </>
        )}
      </View>
    </Screen>
  );
}
