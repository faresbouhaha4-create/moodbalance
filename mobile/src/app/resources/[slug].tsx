import { useMutation, useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { View } from 'react-native';

import { resourcesApi } from '@/api/endpoints';
import { ErrorState, Group, IconButton, LoadingState, Note, Row, Screen, Section, Text, toast } from '@/components/ui';
import { qk, queryClient } from '@/state/queryClient';
import { colors, spacing } from '@/theme/tokens';
import { RESOURCE_CATEGORY } from '@/utils/format';

/** Renders the simple Markdown subset used by articles: "## " headings, "- " lists, paragraphs. */
function ArticleBody({ body }: { body: string }) {
  return (
    <View style={{ gap: spacing.md }}>
      {body.split(/\n{2,}/).map((block, i) => {
        const lines = block.split('\n');
        return (
          <View key={i} style={{ gap: spacing.xs }}>
            {lines.map((line, j) =>
              line.startsWith('## ') ? (
                <Text key={j} variant="heading" style={{ marginTop: spacing.sm }}>
                  {line.slice(3)}
                </Text>
              ) : line.startsWith('- ') ? (
                <Text key={j} style={{ paddingLeft: spacing.md }}>• {line.slice(2)}</Text>
              ) : (
                <Text key={j}>{line}</Text>
              ),
            )}
          </View>
        );
      })}
    </View>
  );
}

export default function ResourceDetail() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const q = useQuery({ queryKey: [...qk.resources, slug], queryFn: () => resourcesApi.get(slug) });
  const toggle = useMutation({
    mutationFn: (save: boolean) => (save ? resourcesApi.save(slug) : resourcesApi.unsave(slug)),
    onSuccess: (_, save) => {
      queryClient.invalidateQueries({ queryKey: qk.resources });
      toast.success(save ? 'Ressource enregistrée' : 'Retirée de tes ressources');
    },
    onError: toast.error,
  });

  if (q.isPending)
    return (
      <Screen back>
        <LoadingState />
      </Screen>
    );
  if (q.isError)
    return (
      <Screen back>
        <ErrorState error={q.error} onRetry={q.refetch} />
      </Screen>
    );
  const r = q.data;
  return (
    <Screen
      back
      right={<IconButton icon={r.saved ? 'bookmark' : 'bookmark-outline'} label={r.saved ? 'Retirer des ressources enregistrées' : 'Enregistrer cette ressource'} color={colors.action} onPress={() => toggle.mutate(!r.saved)} />}
    >
      <View style={{ maxWidth: 620, gap: spacing.md }}>
        <Text variant="display">{r.title}</Text>
        <Text variant="small" muted>
          {RESOURCE_CATEGORY[r.category]} · {r.reading_minutes} min de lecture
        </Text>
        <Text muted>{r.summary}</Text>
        {r.review_status !== 'approved' ? (
          <Note icon="time-outline">Ce contenu est en attente de validation par un·e professionnel·le de santé qualifié·e.</Note>
        ) : (
          r.reviewed_by && (
            <Text variant="small" muted>
              Relu et validé par {r.reviewed_by}.
            </Text>
          )
        )}
        <ArticleBody body={r.body} />
      </View>
      {r.sources.length > 0 && (
        <Section title="Sources">
          <Group>
            {r.sources.map((s, i) => (
              <Row key={s.url} icon="link-outline" title={s.title} subtitle={new URL(s.url).hostname} onPress={() => WebBrowser.openBrowserAsync(s.url)} last={i === r.sources.length - 1} />
            ))}
          </Group>
        </Section>
      )}
      <Text variant="small" muted style={{ marginTop: spacing.lg }}>
        Ces informations sont générales et ne remplacent pas l’avis d’un·e professionnel·le de santé.
      </Text>
    </Screen>
  );
}
