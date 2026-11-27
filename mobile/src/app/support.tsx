import { useQuery } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import * as Localization from 'expo-localization';
import * as WebBrowser from 'expo-web-browser';
import { View } from 'react-native';

import { safetyApi } from '@/api/endpoints';
import { Card, ErrorState, LoadingState, Row, Screen, Section, Text } from '@/components/ui';
import { colors, spacing } from '@/theme/tokens';

/** Crisis orientation. Only verified contacts from the server are shown — no number is ever invented in the app. */
export default function Support() {
  const country = Localization.getLocales()[0]?.regionCode ?? undefined;
  const q = useQuery({ queryKey: ['crisis', country], queryFn: () => safetyApi.crisis(country), staleTime: 3_600_000 });

  return (
    <Screen back title="Besoin d'aide maintenant ?">
      {q.isPending ? (
        <LoadingState lines={2} />
      ) : q.isError ? (
        <>
          <Card tone="hero">
            <Text color={colors.textInverse} variant="bodyStrong">
              Si tu es en danger immédiat, appelle les services d'urgence de ton pays ou rends-toi aux urgences les plus proches.
            </Text>
          </Card>
          <ErrorState error={q.error} onRetry={q.refetch} />
        </>
      ) : (
        <View style={{ gap: spacing.md }}>
          <Card tone="hero" style={{ gap: spacing.md }}>
            {q.data.universal_guidance.map((g) => (
              <Text key={g} color={colors.textInverse}>
                {g}
              </Text>
            ))}
          </Card>
          {q.data.verified_contacts.length > 0 && (
            <Section title="Contacts vérifiés">
              <Card style={{ paddingVertical: spacing.sm }}>
                {q.data.verified_contacts.map((c) => (
                  <Row key={c.phone} icon="call-outline" title={c.name} subtitle={c.phone} onPress={() => Linking.openURL(`tel:${c.phone.replace(/\s/g, '')}`)} />
                ))}
              </Card>
              {q.data.verified_at && (
                <Text variant="small" muted>
                  Vérifié le {q.data.verified_at}.
                </Text>
              )}
            </Section>
          )}
          <Section title="Trouver une ligne d'écoute">
            <Card style={{ paddingVertical: spacing.sm }}>
              {q.data.directories.map((d) => (
                <Row key={d.url} icon="globe-outline" title={d.title} subtitle={new URL(d.url).hostname} onPress={() => WebBrowser.openBrowserAsync(d.url)} />
              ))}
            </Card>
          </Section>
          <Text variant="small" muted>
            {q.data.disclaimer}
          </Text>
        </View>
      )}
    </Screen>
  );
}
