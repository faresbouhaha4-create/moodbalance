import { useMutation, useQuery } from '@tanstack/react-query';
import { useRef } from 'react';
import { View } from 'react-native';

import { sosApi } from '@/api/endpoints';
import type { SosAlert, SosNotificationStatus } from '@/api/types';
import { Button, Group, Row, Text } from '@/components/ui';
import { queryClient, qk } from '@/state/queryClient';
import { colors, spacing } from '@/theme/tokens';

/** Honest wording: "sent" is not "received", "received" is not "read". */
export const NOTIFICATION_STATUS: Record<SosNotificationStatus, string> = {
  created: 'En préparation',
  sending: 'Envoi en cours…',
  sent: 'Envoyé — réception pas encore confirmée',
  delivered: 'Reçu sur son téléphone ou sa messagerie — pas encore lu',
  acknowledged: 'A confirmé avoir reçu ton message',
  failed: 'Pas pu être envoyé',
};

const FINAL: SosNotificationStatus[] = ['delivered', 'acknowledged', 'failed'];

export function AlertStatus({ initial }: { initial: SosAlert }) {
  // Measured on this device from the moment the alert is shown: never compared with the
  // server's clock, so a phone set to the wrong time still follows delivery.
  const shownAt = useRef(Date.now());
  const q = useQuery({
    queryKey: qk.sosAlert(initial.id),
    queryFn: () => sosApi.alert(initial.id),
    initialData: initial,
    // Follow delivery for a few minutes; stops once every message has a final status.
    refetchInterval: (query) => {
      const a = query.state.data;
      const young = Date.now() - shownAt.current < 10 * 60_000;
      return a && young && a.notifications.some((n) => !FINAL.includes(n.status)) ? 3000 : false;
    },
  });
  const retry = useMutation({
    mutationFn: () => sosApi.retry(initial.id),
    onSuccess: () => setTimeout(() => queryClient.invalidateQueries({ queryKey: qk.sosAlert(initial.id) }), 1500),
  });
  const alert = q.data;

  if (alert.notifications.length === 0) {
    return (
      <Text variant="smallStrong" color={colors.danger} accessibilityRole="alert">
        Personne n’a pu être prévenu : aucun de tes contacts n’a encore accepté de recevoir tes alertes. Appelle les secours ou une personne proche directement.
      </Text>
    );
  }
  const failed = alert.notifications.some((n) => n.status === 'failed');

  return (
    <View style={{ gap: spacing.sm }} accessibilityLiveRegion="polite">
      <Group>
        {alert.notifications.map((n, i) => (
          <Row
            key={n.id}
            icon={n.status === 'acknowledged' ? 'checkmark-done-outline' : n.status === 'failed' ? 'alert-circle-outline' : 'time-outline'}
            title={`${n.recipient_label} · ${n.channel === 'sms' ? 'SMS' : 'email'}`}
            subtitle={n.status === 'failed' && n.error ? `${NOTIFICATION_STATUS.failed} : ${n.error}` : NOTIFICATION_STATUS[n.status]}
            danger={n.status === 'failed'}
            last={i === alert.notifications.length - 1}
          />
        ))}
      </Group>
      {failed && <Button label="Réessayer l’envoi" variant="secondary" compact loading={retry.isPending} onPress={() => retry.mutate()} />}
      <Text variant="caption" muted>
        Ce message va à tes contacts, pas aux secours. N’attends pas leur réponse pour appeler le SAMU si tu es en danger.
      </Text>
    </View>
  );
}
