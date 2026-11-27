import * as Localization from 'expo-localization';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ApiError } from '@/api/client';
import { meApi } from '@/api/endpoints';
import { Button, Card, ChipSelector, Screen, Text, TextField, ToggleRow, toast } from '@/components/ui';
import { useAuth } from '@/state/auth';
import { colors, spacing } from '@/theme/tokens';
import { passwordIssues, validateEmail } from '@/utils/validation';

const GOALS = ['Mieux comprendre mes variations', 'Régulariser mon sommeil', 'Exprimer mes émotions', 'Gérer mon stress', 'Préparer mes rendez-vous'];

export default function Register() {
  const register = useAuth((s) => s.register);
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [goals, setGoals] = useState<string[]>([]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [terms, setTerms] = useState(false);
  const [dataConsent, setDataConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const next = () => {
    const e: Record<string, string> = {};
    if (step === 0 && !name.trim()) e.display_name = 'Comment souhaites-tu être appelé·e ?';
    if (step === 1) {
      const em = validateEmail(email);
      if (em) e.email = em;
      const pw = passwordIssues(password);
      if (pw) e.password = pw;
    }
    setErrors(e);
    if (!Object.keys(e).length) setStep((s) => s + 1);
  };

  const submit = async () => {
    setLoading(true);
    try {
      await register({
        email,
        password,
        displayName: name,
        timezone: Localization.getCalendars()[0]?.timeZone ?? 'UTC',
        consents: [
          { consent_type: 'terms', granted: terms },
          { consent_type: 'wellbeing_data_processing', granted: dataConsent },
        ],
      });
      await meApi.updatePreferences({ goals, onboarding_completed: true }).catch(() => undefined);
      toast.success(`Bienvenue, ${name.trim()} 🌙`);
      router.replace('/');
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length) {
        setErrors(err.fieldErrors);
        setStep(err.fieldErrors.email || err.fieldErrors.password ? 1 : 0);
      }
      toast.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen
      back
      title="Créer ton espace"
      subtitle={`Étape ${step + 1} sur 3`}
      footer={
        step < 2 ? (
          <Button label="Continuer" onPress={next} />
        ) : (
          <Button label="Créer mon compte" onPress={submit} loading={loading} disabled={!terms || !dataConsent} accessibilityHint="Les deux consentements sont nécessaires" />
        )
      }
    >
      {step === 0 && (
        <View style={{ gap: spacing.lg }}>
          <TextField label="Ton prénom ou pseudo" value={name} onChangeText={setName} autoFocus maxLength={80} error={errors.display_name} hint="Seulement pour te saluer dans l'application." />
          <Text variant="bodyStrong">Qu'aimerais-tu travailler ? (facultatif)</Text>
          <ChipSelector options={GOALS} selected={goals} onChange={setGoals} />
        </View>
      )}
      {step === 1 && (
        <View style={{ gap: spacing.lg }}>
          <TextField label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" error={errors.email} />
          <TextField
            label="Mot de passe"
            value={password}
            onChangeText={setPassword}
            secure
            autoComplete="new-password"
            textContentType="newPassword"
            error={errors.password}
            hint="10 caractères minimum, avec majuscules, minuscules et un chiffre."
          />
        </View>
      )}
      {step === 2 && (
        <View style={{ gap: spacing.md }}>
          <Card tone="soft">
            <Text variant="bodyStrong">Ce que nous faisons de tes données</Text>
            <Text variant="small" muted>
              Tes observations servent uniquement à t'afficher ton suivi. Ton journal et tes notes sont chiffrés. Rien n'est vendu, rien n'est partagé, aucun modèle n'est
              entraîné avec tes données. Tu peux tout exporter ou tout supprimer depuis les réglages.
            </Text>
          </Card>
          <ToggleRow label="J'accepte les conditions d'utilisation" description="MoodBalance est un outil de bien-être, pas un dispositif médical." value={terms} onChange={setTerms} />
          <ToggleRow
            label="J'accepte le traitement de mes données de bien-être"
            description="Humeur, sommeil et journal sont des données sensibles : ce consentement explicite est nécessaire (RGPD art. 9)."
            value={dataConsent}
            onChange={setDataConsent}
          />
          <Text variant="small" color={colors.textMuted}>
            Tu pourras retirer ton consentement à tout moment en supprimant ton compte.
          </Text>
        </View>
      )}
    </Screen>
  );
}
