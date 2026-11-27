import { useMutation, useQuery } from '@tanstack/react-query';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Alert, Modal, Platform, View } from 'react-native';

import { meApi } from '@/api/endpoints';
import { Button, Card, Row, Screen, Section, Text, TextField, toast } from '@/components/ui';
import { useAuth } from '@/state/auth';
import { colors, spacing } from '@/theme/tokens';
import { dayMonth } from '@/utils/format';

const CONSENT_LABELS: Record<string, string> = {
  terms: "Conditions d'utilisation",
  wellbeing_data_processing: 'Traitement des données de bien-être',
};

export default function Privacy() {
  const consents = useQuery({ queryKey: ['consents'], queryFn: meApi.consents });
  const clearLocal = useAuth((s) => s.clearLocal);
  const [deleting, setDeleting] = useState(false);
  const [password, setPassword] = useState('');

  const exportData = useMutation({
    mutationFn: async () => {
      const data = await meApi.export();
      const json = JSON.stringify(data, null, 2);
      if (Platform.OS === 'web') {
        window.open(URL.createObjectURL(new Blob([json], { type: 'application/json' })), '_blank');
        return;
      }
      const file = new File(Paths.cache, `moodbalance-export-${new Date().toISOString().slice(0, 10)}.json`);
      if (file.exists) file.delete();
      file.create();
      file.write(json);
      await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Mes données MoodBalance' });
    },
    onError: toast.error,
  });

  const deleteAccount = useMutation({
    mutationFn: () => meApi.delete(password),
    onSuccess: async () => {
      setDeleting(false);
      await clearLocal();
      toast.success('Ton compte et toutes tes données ont été supprimés.');
    },
    onError: toast.error,
  });

  return (
    <Screen back title="Confidentialité & données">
      <Card tone="soft">
        <Text variant="bodyStrong">Nos engagements</Text>
        <Text variant="small">• Tes données ne sont jamais vendues ni partagées.</Text>
        <Text variant="small">• Ton journal et tes notes sont chiffrés au repos.</Text>
        <Text variant="small">• Aucun modèle n'est entraîné avec tes données.</Text>
        <Text variant="small">• Les journaux techniques ne contiennent jamais le contenu de ton journal.</Text>
      </Card>

      <Section title="Mes données">
        <Card style={{ paddingVertical: spacing.sm }}>
          <Row icon="download-outline" title="Exporter toutes mes données" subtitle="Fichier JSON (portabilité RGPD)" onPress={() => exportData.mutate()} />
        </Card>
      </Section>

      <Section title="Consentements">
        <Card>
          {consents.data?.map((c, i) => (
            <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text variant="small">{CONSENT_LABELS[c.consent_type] ?? c.consent_type}</Text>
              <Text variant="small" muted>
                {c.granted ? 'Accordé' : 'Refusé'} · {dayMonth(c.created_at.slice(0, 10))} · v{c.version}
              </Text>
            </View>
          ))}
          <Text variant="small" muted>
            Les données de bien-être ne peuvent être traitées sans ton consentement. Pour le retirer, supprime ton compte : toutes les données seront effacées.
          </Text>
        </Card>
      </Section>

      <Section title="Zone sensible">
        <Card style={{ paddingVertical: spacing.sm }}>
          <Row icon="trash-outline" title="Supprimer mon compte" subtitle="Définitif : humeur, sommeil, journal, rappels…" danger onPress={() => setDeleting(true)} />
        </Card>
      </Section>

      <Modal visible={deleting} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setDeleting(false)}>
        <Screen
          title="Supprimer mon compte"
          right={<Button label="Annuler" variant="ghost" compact onPress={() => setDeleting(false)} />}
          footer={
            <Button
              label="Supprimer définitivement"
              variant="danger"
              disabled={!password}
              loading={deleteAccount.isPending}
              onPress={() =>
                Alert.alert('Dernière confirmation', 'Toutes tes données seront supprimées immédiatement et ne pourront pas être récupérées.', [
                  { text: 'Annuler', style: 'cancel' },
                  { text: 'Supprimer', style: 'destructive', onPress: () => deleteAccount.mutate() },
                ])
              }
            />
          }
        >
          <Text>Cette action supprime immédiatement ton compte et l'ensemble de tes données. Tu peux d'abord exporter tes données si tu souhaites les conserver.</Text>
          <TextField label="Confirme avec ton mot de passe" value={password} onChangeText={setPassword} secure textContentType="password" />
          <Text variant="small" color={colors.textMuted}>
            Les sauvegardes chiffrées sont purgées selon leur cycle de rotation (30 jours maximum).
          </Text>
        </Screen>
      </Modal>
    </Screen>
  );
}
