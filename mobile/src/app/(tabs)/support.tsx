import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { View } from 'react-native';

import { resourcesApi, supportPlanApi, wellnessApi } from '@/api/endpoints';
import { Button, ErrorState, Group, LoadingState, Note, Row, Screen, Section, Text } from '@/components/ui';
import { qk } from '@/state/queryClient';
import { spacing } from '@/theme/tokens';
import { EXERCISE_CATEGORY, RESOURCE_CATEGORY } from '@/utils/format';

const PLAN_PREVIEW: { key: 'warning_signs' | 'helpful_actions' | 'trusted_contacts' | 'care_agreements'; label: string }[] = [
  { key: 'warning_signs', label: 'Mes signes à surveiller' },
  { key: 'helpful_actions', label: 'Ce qui m’aide' },
  { key: 'trusted_contacts', label: 'Personnes de confiance' },
  { key: 'care_agreements', label: 'Convenu avec mon soignant' },
];

export default function SupportSpace() {
  const plan = useQuery({ queryKey: qk.supportPlan, queryFn: supportPlanApi.get });
  const exercises = useQuery({ queryKey: qk.exercises, queryFn: () => wellnessApi.exercises() });
  const resources = useQuery({ queryKey: qk.resources, queryFn: () => resourcesApi.list() });

  return (
    <Screen title="Soutien" subtitle="Ce qui peut t’aider, rassemblé au même endroit.">
      <Button label="Besoin d’aide maintenant" icon="call-outline" onPress={() => router.push('/crisis')} accessibilityHint="Ressources d’urgence et lignes d’écoute" style={{ marginTop: spacing.sm }} />

      <Group style={{ marginTop: spacing.lg }}>
        <Row icon="chatbubbles-outline" title="Parler à mon assistant" subtitle="Dire ce que tu traverses, être écouté·e, prendre du recul" onPress={() => router.push('/assistant')} last />
      </Group>

      <Section title="Mon plan de soutien" action={plan.data?.exists ? { label: 'Modifier', onPress: () => router.push('/plan') } : undefined}>
        {plan.isPending ? (
          <LoadingState lines={1} />
        ) : plan.isError ? (
          <ErrorState error={plan.error} onRetry={plan.refetch} />
        ) : plan.data.exists ? (
          <Group>
            {PLAN_PREVIEW.filter((p) => plan.data[p.key]).map((p, i, arr) => (
              <Row key={p.key} title={p.label} subtitle={plan.data[p.key] ?? undefined} onPress={() => router.push('/plan')} last={i === arr.length - 1} />
            ))}
          </Group>
        ) : (
          <View style={{ gap: spacing.md }}>
            <Text muted>
              Note à l’avance tes signes personnels, ce qui t’aide et qui contacter. Idéalement avec ton ou ta professionnel·le de santé, à un moment où tu te sens stable.
            </Text>
            <Button label="Préparer mon plan" variant="secondary" icon="create-outline" onPress={() => router.push('/plan')} />
          </View>
        )}
      </Section>

      <Section title="Pratiques apaisantes" action={{ label: 'Tout voir', onPress: () => router.push('/wellness') }}>
        {exercises.data && (
          <Group>
            {exercises.data.slice(0, 4).map((e, i) => (
              <Row
                key={e.id}
                icon={EXERCISE_CATEGORY[e.category].icon}
                title={e.title}
                subtitle={`${EXERCISE_CATEGORY[e.category].label} · ${e.duration_minutes} min`}
                onPress={() => router.push(`/wellness/${e.slug}`)}
                last={i === 3}
              />
            ))}
          </Group>
        )}
      </Section>

      <Section title="Comprendre" action={{ label: 'Tout voir', onPress: () => router.push('/resources') }}>
        {resources.data && (
          <Group>
            {resources.data.slice(0, 3).map((r, i) => (
              <Row key={r.id} title={r.title} subtitle={`${RESOURCE_CATEGORY[r.category]} · ${r.reading_minutes} min`} onPress={() => router.push(`/resources/${r.slug}`)} last={i === 2} />
            ))}
          </Group>
        )}
      </Section>

      <View style={{ marginTop: spacing.xxl }}>
        <Note>MoodBalance n’est pas un service d’urgence et personne ne surveille tes données. En cas de danger immédiat, appelle les services d’urgence de ton pays.</Note>
      </View>
    </Screen>
  );
}
