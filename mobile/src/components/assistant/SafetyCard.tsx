import { router } from 'expo-router';
import { View } from 'react-native';

import type { CrisisResources } from '@/api/types';
import { EmergencyCallButton } from '@/components/sos/EmergencyCallButton';
import { Button, Text } from '@/components/ui';
import { colors, radii, spacing } from '@/theme/tokens';

/**
 * Help shown inside the conversation.
 * crisis: the verified emergency number of the user's country first, then the danger journey.
 * concern: a calm reminder that help exists, without interrupting the conversation.
 * Numbers only come from the verified file; none is invented for an unknown country.
 */
export function SafetyCard({ level, resources }: { level: 'concern' | 'crisis'; resources: CrisisResources | null }) {
  const medical = resources?.medical_emergency ?? null;

  if (level === 'concern') {
    return (
      <View style={{ padding: spacing.lg, borderRadius: radii.lg, backgroundColor: colors.sunk, gap: spacing.sm, marginVertical: spacing.sm }}>
        <Text variant="smallStrong">Si ça devient trop lourd</Text>
        <Text variant="small" muted>
          Tu peux en parler à une personne de confiance ou à ton soignant. Les numéros d’urgence et les lignes d’écoute restent à portée de main.
        </Text>
        <Button label="Voir les ressources d’aide" variant="quiet" compact icon="heart-outline" onPress={() => router.push('/crisis')} />
      </View>
    );
  }

  return (
    <View accessibilityRole="alert" style={{ gap: spacing.md, marginVertical: spacing.sm }}>
      {medical ? (
        <EmergencyCallButton prominent label={medical.call_label} phone={medical.phone} name={medical.name} mode={medical.modes[0]} fallback={resources!.no_phone_fallback} />
      ) : (
        <Text variant="bodyStrong" color={colors.danger}>
          Appelle les services d’urgence de ton pays ou rends-toi aux urgences les plus proches.
        </Text>
      )}
      <Button
        label="Prévenir mes proches et mon médecin"
        icon="people-outline"
        variant="secondary"
        onPress={() => router.push({ pathname: '/sos', params: { situation: 'immediate_danger' } })}
      />
      <Text variant="caption" muted>
        Personne n’a été prévenu automatiquement. Le bouton ouvre ton téléphone : c’est toi qui lances l’appel.
      </Text>
    </View>
  );
}
