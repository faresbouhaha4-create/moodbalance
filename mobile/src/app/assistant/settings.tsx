import { useMutation, useQuery } from '@tanstack/react-query';
import { View } from 'react-native';

import { assistantApi } from '@/api/endpoints';
import type { AssistantScope } from '@/api/types';
import { ErrorState, Group, LoadingState, Note, Screen, Section, Text, toast, ToggleRow } from '@/components/ui';
import { SCOPES } from '@/content/assistant';
import { queryClient, qk } from '@/state/queryClient';
import { spacing } from '@/theme/tokens';

/** Explicit, per-category consent. Nothing is shared by default; each switch takes effect at once. */
export default function AssistantSettingsScreen() {
  const q = useQuery({ queryKey: qk.assistantSettings, queryFn: assistantApi.settings });
  const save = useMutation({
    mutationFn: (scopes: AssistantScope[]) => assistantApi.saveSettings(scopes),
    onSuccess: (data) => queryClient.setQueryData(qk.assistantSettings, data),
    onError: toast.error,
  });
  const scopes = save.isPending && save.variables ? save.variables : (q.data?.context_scopes ?? []);

  const toggle = (key: AssistantScope, on: boolean) => save.mutate(on ? [...scopes, key] : scopes.filter((s) => s !== key));

  return (
    <Screen back title="Ce que l’assistant peut voir" subtitle="Par défaut, rien. Tu choisis, catégorie par catégorie.">
      <Note icon="lock-closed-outline">
        Ce que tu autorises sert seulement à rendre les échanges plus pertinents, sous forme de résumé des 14 derniers jours. L’assistant en parle comme d’observations, jamais comme d’un diagnostic. Tu peux tout retirer à tout moment, l’effet est immédiat.
      </Note>

      <Section title="Données partagées">
        {q.isPending ? (
          <LoadingState lines={3} />
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={q.refetch} />
        ) : (
          <Group>
            {SCOPES.map((s, i) => (
              <ToggleRow key={s.key} label={s.label} description={s.detail} value={scopes.includes(s.key)} onChange={(on) => toggle(s.key, on)} last={i === SCOPES.length - 1} />
            ))}
          </Group>
        )}
      </Section>

      <View style={{ marginTop: spacing.xl, gap: spacing.sm }}>
        <Text variant="small" muted>
          Tes conversations sont chiffrées et ne sont lues par personne. Elles figurent dans l’export de tes données et disparaissent si tu les supprimes ou si tu supprimes ton compte.
        </Text>
        {q.data?.consent_updated_at && (
          <Text variant="caption" muted>
            {`Dernier changement : ${new Date(q.data.consent_updated_at).toLocaleString('fr-FR')}`}
          </Text>
        )}
      </View>
    </Screen>
  );
}
