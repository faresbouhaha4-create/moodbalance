import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { View } from 'react-native';

import { Button, Group, Note, Row, Screen, Section, Text } from '@/components/ui';
import { CountryPicker } from '@/components/sos/CountryPicker';
import { EmergencyCallButton } from '@/components/sos/EmergencyCallButton';
import { useCrisisResources } from '@/hooks/useCrisisResources';
import { useAuth } from '@/state/auth';
import { colors, spacing } from '@/theme/tokens';

/**
 * Emergency screen. The medical emergency number (SAMU in Tunisia) comes first and largest.
 * Numbers only come from the verified file (server, or the copy embedded in the app when
 * offline): none is ever invented, and none is shown for a country we have not verified.
 */
export default function Crisis() {
  const { data, country } = useCrisisResources();
  const signedIn = useAuth((s) => s.status === 'signedIn');
  const medical = data.medical_emergency;
  const others = data.emergency.filter((e) => e !== medical && e.phone !== medical?.phone);

  return (
    <Screen back title="Besoin d’aide maintenant">
      <View style={{ gap: spacing.lg, paddingTop: spacing.sm }}>
        {medical ? (
          <EmergencyCallButton prominent label={medical.call_label} phone={medical.phone} name={medical.name} mode={medical.modes[0]} fallback={data.no_phone_fallback} />
        ) : (
          <View style={{ gap: spacing.sm }} accessibilityRole="alert">
            <Text variant="title" color={colors.danger}>
              Si tu es en danger immédiat, appelle les services d’urgence de ton pays ou rends-toi aux urgences les plus proches.
            </Text>
            <Text muted>
              Nous n’avons pas encore de numéro vérifié pour {data.country_name ?? 'ton pays'}. Nous préférons ne rien afficher plutôt qu’un numéro incertain.
            </Text>
          </View>
        )}
        <Text variant="small" muted>
          {data.call_notice}
        </Text>
        <CountryPicker current={country} currentName={data.country_name} />
      </View>

      <Section title="Je suis en danger ou je risque de passer à l’acte">
        <Text muted>Appeler les secours, prévenir tes proches et ton médecin : tout est au même endroit, sans formulaire.</Text>
        <Button
          label="Je suis en danger immédiat"
          icon="alert-circle-outline"
          variant="secondary"
          onPress={() => router.push({ pathname: '/sos', params: { situation: 'immediate_danger' } })}
          style={{ marginTop: spacing.md }}
        />
      </Section>

      {others.length > 0 && (
        <Section title="Autres numéros d’urgence">
          <View style={{ gap: spacing.md }}>
            {others.map((e) => (
              <EmergencyCallButton key={e.phone} label={e.call_label} phone={e.phone} name={e.name} mode={e.modes[0]} fallback={data.no_phone_fallback} />
            ))}
          </View>
        </Section>
      )}

      {data.suicide_prevention.length > 0 && (
        <Section title="Parler à quelqu’un">
          <View style={{ gap: spacing.md }}>
            {data.suicide_prevention.map((l) => (
              <EmergencyCallButton key={l.phone} label={l.call_label} phone={l.phone} name={l.name} mode={l.modes[0]} fallback={data.no_phone_fallback} />
            ))}
          </View>
        </Section>
      )}

      <Section title="Ensuite">
        <Group>
          {data.universal_guidance.slice(1).map((g, i, arr) => (
            <Row key={g} title={g} last={i === arr.length - 1} />
          ))}
        </Group>
      </Section>

      {signedIn && (
        <Section title="Tes repères">
          <Group>
            <Row icon="document-text-outline" title="Relire mon plan de soutien" subtitle="Tes signes, ce qui t’aide, qui contacter" onPress={() => router.push('/plan')} />
            <Row icon="people-outline" title="Mes contacts de confiance" subtitle="Proches et médecin à prévenir si tu demandes de l’aide" onPress={() => router.push('/settings/contacts')} last />
          </Group>
        </Section>
      )}

      <Section title="Trouver une ligne d’écoute">
        <Group>
          {data.directories.map((d, i) => (
            <Row key={d.url} icon="globe-outline" title={d.title} subtitle={new URL(d.url).hostname} onPress={() => WebBrowser.openBrowserAsync(d.url)} last={i === data.directories.length - 1} />
          ))}
        </Group>
        {data.note && (
          <Text variant="small" muted style={{ marginTop: spacing.sm }}>
            {data.note}
          </Text>
        )}
      </Section>

      <View style={{ marginTop: spacing.xxl, gap: spacing.sm }}>
        <Note>{data.disclaimer}</Note>
        {data.verified_at && (
          <Text variant="caption" muted>
            {`Numéros vérifiés le ${data.verified_at} · ${data.sources.map((s) => new URL(s.url).hostname).join(', ')}`}
          </Text>
        )}
      </View>
    </Screen>
  );
}
