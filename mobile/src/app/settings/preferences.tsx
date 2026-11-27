import { useEffect, useState } from 'react';
import { View } from 'react-native';

import type { HideableMetric } from '@/api/types';
import { Button, Card, ChipSelector, ErrorState, LoadingState, Screen, Section, Text, TextField, ToggleRow, toast } from '@/components/ui';
import { usePreferences } from '@/hooks/usePreferences';
import { spacing } from '@/theme/tokens';
import { DEFAULT_SCALE } from '@/utils/format';

const METRICS: { key: HideableMetric; label: string }[] = [
  { key: 'energy', label: 'Énergie' },
  { key: 'stress', label: 'Stress' },
  { key: 'irritability', label: 'Irritabilité' },
  { key: 'sleep', label: 'Sommeil' },
  { key: 'mood', label: 'Humeur (dans les graphiques)' },
];
const ANCHORS = ['0', '5', '10'];

export default function PreferencesScreen() {
  const { query, prefs, update, saving } = usePreferences();
  const [labels, setLabels] = useState<Record<string, string>>({});
  const [emotions, setEmotions] = useState<string[]>([]);
  const [factors, setFactors] = useState<string[]>([]);

  useEffect(() => {
    if (!prefs) return;
    setLabels({ ...DEFAULT_SCALE, ...prefs.mood_scale_labels });
    setEmotions(prefs.custom_emotions);
    setFactors(prefs.custom_factors);
  }, [prefs]);

  if (query.isPending)
    return (
      <Screen back title="Préférences">
        <LoadingState />
      </Screen>
    );
  if (query.isError || !prefs)
    return (
      <Screen back title="Préférences">
        <ErrorState error={query.error} onRetry={query.refetch} />
      </Screen>
    );

  const hidden = new Set(prefs.hidden_metrics);
  const toggleMetric = (m: HideableMetric, hide: boolean) => {
    const next = new Set(hidden);
    if (hide) next.add(m);
    else next.delete(m);
    update({ hidden_metrics: [...next] });
  };

  return (
    <Screen back title="Préférences" subtitle="Adapte MoodBalance à ta façon de vivre tes variations.">
      <Section title="Ton échelle d'humeur">
        <Card>
          <Text variant="small" muted>
            Choisis les mots qui te parlent pour le bas, le milieu et le haut de l'échelle (0 à 10).
          </Text>
          {ANCHORS.map((k) => (
            <TextField key={k} label={`Niveau ${k}`} value={labels[k] ?? ''} maxLength={32} onChangeText={(v) => setLabels((l) => ({ ...l, [k]: v }))} />
          ))}
          <Button
            label="Enregistrer l'échelle"
            variant="secondary"
            compact
            loading={saving}
            onPress={() => {
              const clean = Object.fromEntries(Object.entries(labels).filter(([, v]) => v.trim()).map(([k, v]) => [k, v.trim()]));
              update({ mood_scale_labels: clean }).then(() => toast.success('Échelle enregistrée'));
            }}
          />
        </Card>
      </Section>

      <Section title="Mes émotions et facteurs">
        <Card style={{ gap: spacing.md }}>
          <Text variant="bodyStrong">Émotions personnalisées</Text>
          <ChipSelector options={[]} selected={emotions} onChange={setEmotions} allowCustom customPlaceholder="Ajouter une émotion…" />
          <Text variant="bodyStrong">Facteurs personnalisés</Text>
          <ChipSelector options={[]} selected={factors} onChange={setFactors} allowCustom customPlaceholder="Ajouter un facteur…" />
          <Button
            label="Enregistrer"
            variant="secondary"
            compact
            loading={saving}
            onPress={() => update({ custom_emotions: emotions, custom_factors: factors }).then(() => toast.success('Listes enregistrées'))}
          />
        </Card>
      </Section>

      <Section title="Indicateurs affichés">
        <Card>
          <Text variant="small" muted>
            Tu peux masquer des indicateurs si les voir ne t'aide pas en ce moment. Tes données restent conservées.
          </Text>
          {METRICS.map((m) => (
            <ToggleRow key={m.key} label={m.label} value={!hidden.has(m.key)} onChange={(v) => toggleMetric(m.key, !v)} />
          ))}
        </Card>
      </Section>

      <Section title="Confort visuel">
        <Card>
          <ToggleRow
            label="Réduire les animations"
            description="Les animations sont aussi réduites automatiquement si ton téléphone le demande."
            value={prefs.reduce_motion}
            onChange={(v) => update({ reduce_motion: v })}
          />
        </Card>
      </Section>
      <View style={{ height: spacing.xl }} />
    </Screen>
  );
}
