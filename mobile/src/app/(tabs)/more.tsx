import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Alert } from 'react-native';

import { meApi } from '@/api/endpoints';
import { Card, Row, Screen, Section, Text } from '@/components/ui';
import { useAuth } from '@/state/auth';
import { qk } from '@/state/queryClient';
import { spacing } from '@/theme/tokens';

export default function More() {
  const me = useQuery({ queryKey: qk.me, queryFn: meApi.get });
  const logout = useAuth((s) => s.logout);

  return (
    <Screen title="Plus" subtitle={me.data ? me.data.email : undefined}>
      {me.data && !me.data.email_verified && (
        <Card tone="soft" style={{ paddingVertical: spacing.sm }}>
          <Row icon="mail-unread-outline" title="Vérifie ton adresse email" subtitle="Utile pour récupérer ton compte si tu oublies ton mot de passe." onPress={() => router.push('/settings/verify-email')} />
        </Card>
      )}
      <Section title="Prendre soin de soi">
        <Card style={{ paddingVertical: spacing.sm }}>
          <Row icon="leaf-outline" title="Bien-être & relaxation" subtitle="Respiration, ancrage, méditation" onPress={() => router.push('/wellness')} />
          <Row icon="library-outline" title="Ressources" subtitle="Comprendre, apprendre, échanger" onPress={() => router.push('/resources')} />
          <Row icon="notifications-outline" title="Rappels" subtitle="Doux et entièrement facultatifs" onPress={() => router.push('/reminders')} />
          <Row icon="document-text-outline" title="Rapports" subtitle="Préparer un résumé PDF" onPress={() => router.push('/reports')} />
        </Card>
      </Section>
      <Section title="Mon espace">
        <Card style={{ paddingVertical: spacing.sm }}>
          <Row icon="person-outline" title="Profil & sécurité" subtitle="Prénom, mot de passe, appareils" onPress={() => router.push('/settings/profile')} />
          <Row icon="options-outline" title="Préférences" subtitle="Échelle, émotions, indicateurs masqués" onPress={() => router.push('/settings/preferences')} />
          <Row icon="shield-checkmark-outline" title="Confidentialité & données" subtitle="Export, consentements, suppression" onPress={() => router.push('/settings/privacy')} />
        </Card>
      </Section>
      <Section title="Soutien">
        <Card tone="soft" style={{ paddingVertical: spacing.sm }}>
          <Row icon="heart-outline" title="Besoin d'aide maintenant ?" subtitle="Ressources d'urgence et de soutien" onPress={() => router.push('/support')} />
        </Card>
      </Section>
      <Card style={{ marginTop: spacing.xl, paddingVertical: spacing.sm }}>
        <Row
          icon="log-out-outline"
          title="Se déconnecter"
          danger
          onPress={() => Alert.alert('Se déconnecter ?', undefined, [{ text: 'Annuler', style: 'cancel' }, { text: 'Se déconnecter', style: 'destructive', onPress: () => logout() }])}
        />
      </Card>
      <Text variant="small" muted center style={{ marginTop: spacing.xl }}>
        MoodBalance 1.0 · Application de bien-être, pas un dispositif médical.
      </Text>
    </Screen>
  );
}
