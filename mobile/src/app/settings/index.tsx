import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Alert, View } from 'react-native';

import { meApi } from '@/api/endpoints';
import { Button, Group, Row, Screen, Section, Text } from '@/components/ui';
import { useAuth } from '@/state/auth';
import { qk } from '@/state/queryClient';
import { spacing } from '@/theme/tokens';

export default function Settings() {
  const me = useQuery({ queryKey: qk.me, queryFn: meApi.get });
  const logout = useAuth((s) => s.logout);

  return (
    <Screen back title="Réglages" subtitle={me.data ? `${me.data.display_name} · ${me.data.email}` : undefined}>
      {me.data && !me.data.email_verified && (
        <Group style={{ marginTop: spacing.sm }}>
          <Row icon="mail-unread-outline" title="Vérifie ton adresse email" subtitle="Utile pour récupérer ton compte en cas d’oubli du mot de passe." onPress={() => router.push('/settings/verify-email')} last />
        </Group>
      )}

      <Section title="Ton suivi">
        <Group>
          <Row icon="options-outline" title="Préférences" subtitle="Dimensions du check-in, échelle, indicateurs affichés" onPress={() => router.push('/settings/preferences')} />
          <Row icon="notifications-outline" title="Rappels" subtitle="Doux, et entièrement facultatifs" onPress={() => router.push('/reminders')} />
          <Row icon="document-text-outline" title="Résumé pour ton soignant" subtitle="Un PDF dont tu choisis le contenu" onPress={() => router.push('/reports')} />
          <Row icon="people-outline" title="Contacts de confiance" subtitle="Proches et médecin à prévenir en cas de besoin" onPress={() => router.push('/settings/contacts')} last />
        </Group>
      </Section>

      <Section title="Compte et confidentialité">
        <Group>
          <Row icon="person-outline" title="Profil et sécurité" subtitle="Prénom, mot de passe, appareils connectés" onPress={() => router.push('/settings/profile')} />
          <Row icon="shield-checkmark-outline" title="Confidentialité et données" subtitle="Export, consentements, suppression du compte" onPress={() => router.push('/settings/privacy')} last />
        </Group>
      </Section>

      <View style={{ marginTop: spacing.xxxl, gap: spacing.md }}>
        <Button
          label="Se déconnecter"
          variant="secondary"
          onPress={() => Alert.alert('Se déconnecter ?', undefined, [{ text: 'Annuler', style: 'cancel' }, { text: 'Se déconnecter', style: 'destructive', onPress: () => logout() }])}
        />
        <Text variant="caption" muted center>
          MoodBalance 1.1 · outil de suivi personnel, pas un dispositif médical.
        </Text>
      </View>
    </Screen>
  );
}
