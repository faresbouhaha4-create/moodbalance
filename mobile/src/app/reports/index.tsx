import { useMutation, useQuery } from '@tanstack/react-query';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Platform, View } from 'react-native';

import { insightsApi } from '@/api/endpoints';
import type { ReportSection } from '@/api/types';
import { Button, Card, Chip, Row, Screen, Section, Segmented, Text, ToggleRow, toast } from '@/components/ui';
import { qk, queryClient } from '@/state/queryClient';
import { spacing } from '@/theme/tokens';
import { dayMonth, toDayISO } from '@/utils/format';

const SECTIONS: { key: ReportSection; label: string }[] = [
  { key: 'mood', label: "Évolution de l'humeur" },
  { key: 'sleep', label: 'Historique du sommeil' },
  { key: 'trends', label: 'Tendances observées' },
  { key: 'factors', label: 'Facteurs et émotions' },
  { key: 'entries_summary', label: 'Résumé des observations' },
];

export default function Reports() {
  const [days, setDays] = useState<'14' | '30' | '90'>('30');
  const [sections, setSections] = useState<ReportSection[]>(['mood', 'sleep', 'trends']);
  const [includeNotes, setIncludeNotes] = useState(false);
  const history = useQuery({ queryKey: qk.reports, queryFn: insightsApi.reportHistory });

  const generate = useMutation({
    mutationFn: async () => {
      const end = new Date();
      const start = new Date();
      start.setDate(end.getDate() - (Number(days) - 1));
      const body = { start: toDayISO(start), end: toDayISO(end), sections, include_notes: includeNotes && sections.includes('entries_summary') };
      const pdf = await insightsApi.reportPdf(body);
      const name = `moodbalance-${body.start}-${body.end}.pdf`;
      if (Platform.OS === 'web') {
        const url = URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' }));
        window.open(url, '_blank');
        return;
      }
      // Stored only in the app's cache, then handed to the OS share sheet: the user decides where it goes.
      const file = new File(Paths.cache, name);
      if (file.exists) file.delete();
      file.create();
      file.write(new Uint8Array(pdf));
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', dialogTitle: 'Résumé MoodBalance', UTI: 'com.adobe.pdf' });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.reports });
      toast.success('Résumé prêt');
    },
    onError: toast.error,
  });

  const toggle = (k: ReportSection) => setSections((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k]));

  return (
    <Screen back title="Rapports" subtitle="Prépare un résumé de ton suivi pour un·e professionnel·le de santé.">
      <Card tone="soft">
        <Text variant="small">
          Le PDF est créé sur ton téléphone à ta demande. MoodBalance ne l'envoie jamais à personne : c'est toi qui choisis de le partager, ou non.
        </Text>
      </Card>
      <Section title="Période">
        <Segmented
          value={days}
          onChange={setDays}
          options={[
            { value: '14', label: '14 jours' },
            { value: '30', label: '30 jours' },
            { value: '90', label: '90 jours' },
          ]}
        />
      </Section>
      <Section title="Contenu">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {SECTIONS.map((s) => (
            <Chip key={s.key} label={s.label} selected={sections.includes(s.key)} onPress={() => toggle(s.key)} />
          ))}
        </View>
        {sections.includes('entries_summary') && (
          <ToggleRow label="Inclure mes notes privées" description="Désactivé par défaut. Les notes du journal ne sont jamais incluses." value={includeNotes} onChange={setIncludeNotes} />
        )}
      </Section>
      <Button label="Générer le PDF" icon="document-text-outline" disabled={!sections.length} loading={generate.isPending} onPress={() => generate.mutate()} style={{ marginTop: spacing.xl }} />
      {!!history.data?.length && (
        <Section title="Résumés générés">
          <Card style={{ paddingVertical: spacing.sm }}>
            {history.data.map((h) => (
              <Row key={h.id} icon="time-outline" title={`Du ${dayMonth(h.period_start)} au ${dayMonth(h.period_end)}`} subtitle={`Créé le ${dayMonth(h.created_at.slice(0, 10))} · ${h.sections.length} section(s)`} />
            ))}
          </Card>
          <Text variant="small" muted>
            Seule la date de génération est conservée, pas le contenu du PDF.
          </Text>
        </Section>
      )}
    </Screen>
  );
}
