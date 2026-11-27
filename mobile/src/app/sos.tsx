import { useMutation, useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ApiError } from '@/api/client';
import { sosApi } from '@/api/endpoints';
import type { SosAlert, SosSituation } from '@/api/types';
import { Button, Group, Note, Row, Screen, Section, Text } from '@/components/ui';
import { AlertStatus } from '@/components/sos/AlertStatus';
import { EmergencyCallButton } from '@/components/sos/EmergencyCallButton';
import { useCrisisResources } from '@/hooks/useCrisisResources';
import { useAuth } from '@/state/auth';
import { qk } from '@/state/queryClient';
import { colors, spacing } from '@/theme/tokens';
import { dial } from '@/utils/call';

const SITUATIONS: SosSituation[] = ['self_harm_fear', 'suicidal_thoughts', 'may_act', 'immediate_danger', 'contact_trusted'];

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <View style={{ marginTop: spacing.xl, gap: spacing.md }} accessibilityLabel={`Étape ${n} : ${title}`}>
      <Text variant="heading" accessibilityRole="header">{`${n}. ${title}`}</Text>
      {children}
    </View>
  );
}

function errorText(e: unknown): string {
  return e instanceof ApiError ? e.message : 'L’envoi n’a pas pu partir (pas de connexion ?). Appelle directement les secours ou un proche.';
}

/**
 * Immediate danger. In this order, all on one screen, nothing to fill in:
 * 1. call the SAMU (never waits for anything else), 2. alert trusted people,
 * 3. reach the doctor, 4. the other emergency resources.
 */
export default function Sos() {
  const params = useLocalSearchParams<{ situation?: string }>();
  const situation: SosSituation = SITUATIONS.includes(params.situation as SosSituation) ? (params.situation as SosSituation) : 'immediate_danger';
  const signedIn = useAuth((s) => s.status === 'signedIn');
  const { data } = useCrisisResources();
  const medical = data.medical_emergency;

  const contacts = useQuery({ queryKey: qk.sosContacts, queryFn: sosApi.contacts, enabled: signedIn });
  const people = (contacts.data ?? []).filter((c) => c.kind === 'person');
  const doctors = (contacts.data ?? []).filter((c) => c.kind === 'professional');
  const alertablePeople = people.filter((c) => c.can_be_alerted);
  const alertableDoctors = doctors.filter((c) => c.can_be_alerted);

  const [peopleAlert, setPeopleAlert] = useState<SosAlert | null>(null);
  const [doctorAlert, setDoctorAlert] = useState<SosAlert | null>(null);
  const alertPeople = useMutation({ mutationFn: () => sosApi.sendAlert({ situation, contact_ids: null }), onSuccess: setPeopleAlert });
  const alertDoctor = useMutation({
    mutationFn: () => sosApi.sendAlert({ situation, include_professional: true, contact_ids: [] }),
    onSuccess: setDoctorAlert,
  });

  return (
    <Screen back title="Tu n’es pas seul·e" subtitle="Une chose à la fois. Commence par appeler les secours.">
      <Step n={1} title={medical ? medical.call_label : 'Appeler les secours'}>
        {medical ? (
          <EmergencyCallButton prominent label={medical.call_label} phone={medical.phone} name={medical.name} mode={medical.modes[0]} fallback={data.no_phone_fallback} />
        ) : (
          <Text variant="bodyStrong" color={colors.danger} accessibilityRole="alert">
            Appelle les services d’urgence de ton pays ou rends-toi aux urgences les plus proches. Nous n’avons pas de numéro vérifié pour ton pays.
          </Text>
        )}
        <Text variant="small" muted>
          {data.call_notice}
        </Text>
      </Step>

      <Step n={2} title="Prévenir mes proches de confiance">
        {!signedIn ? (
          <Text muted>Connecte-toi pour prévenir tes proches. Tu peux aussi les appeler directement.</Text>
        ) : peopleAlert ? (
          <AlertStatus initial={peopleAlert} />
        ) : contacts.isPending ? (
          <Text muted>Chargement de tes contacts…</Text>
        ) : alertablePeople.length > 0 ? (
          <>
            <Button
              label={`Prévenir ${alertablePeople.length === 1 ? alertablePeople[0].name : `mes ${alertablePeople.length} proches`}`}
              icon="people"
              loading={alertPeople.isPending}
              onPress={() => alertPeople.mutate()}
              accessibilityHint="Envoie tout de suite un message d’alerte à tes contacts de confiance"
            />
            {alertPeople.isError && (
              <Text variant="smallStrong" color={colors.danger} accessibilityRole="alert">
                {errorText(alertPeople.error)}
              </Text>
            )}
          </>
        ) : (
          <View style={{ gap: spacing.sm }}>
            <Text muted>
              {people.length > 0
                ? 'Tes proches n’ont pas encore accepté de recevoir tes alertes. Tu peux les appeler directement.'
                : 'Tu n’as pas encore de contact de confiance. Tu pourras en ajouter plus tard, quand tu iras mieux.'}
            </Text>
            {people.filter((p) => p.phone).map((p) => (
              <Button key={p.id} label={`Appeler ${p.name}`} icon="call-outline" variant="secondary" compact onPress={() => dial(p.phone!)} />
            ))}
          </View>
        )}
      </Step>

      <Step n={3} title="Contacter mon médecin">
        {!signedIn || doctors.length === 0 ? (
          <Text muted>
            {signedIn
              ? 'Aucun professionnel de santé enregistré. Tu peux en ajouter un dans tes contacts de confiance.'
              : 'Connecte-toi pour retrouver les coordonnées de ton médecin.'}
          </Text>
        ) : (
          <View style={{ gap: spacing.sm }}>
            {doctors.filter((d) => d.phone).map((d) => (
              <Button key={d.id} label={`Appeler ${d.name}`} icon="call-outline" variant="secondary" onPress={() => dial(d.phone!)} />
            ))}
            {doctorAlert ? (
              <AlertStatus initial={doctorAlert} />
            ) : alertableDoctors.length > 0 ? (
              <Button label="Envoyer un message d’alerte à mon médecin" icon="medkit-outline" variant="secondary" loading={alertDoctor.isPending} onPress={() => alertDoctor.mutate()} />
            ) : null}
            {alertDoctor.isError && (
              <Text variant="smallStrong" color={colors.danger} accessibilityRole="alert">
                {errorText(alertDoctor.error)}
              </Text>
            )}
          </View>
        )}
      </Step>

      <Step n={4} title="Autres ressources d’urgence">
        <Group>
          {data.emergency
            .filter((e) => e.phone !== medical?.phone)
            .map((e) => (
              <Row key={e.phone} icon={e.modes[0] === 'sms' ? 'chatbox-outline' : 'call-outline'} title={e.call_label} value={e.phone} onPress={() => dial(e.phone, e.modes[0])} />
            ))}
          {data.suicide_prevention.map((l) => (
            <Row key={l.phone} icon="call-outline" title={l.call_label} value={l.phone} onPress={() => dial(l.phone, l.modes[0])} />
          ))}
          <Row icon="list-outline" title="Toutes les ressources et lignes d’écoute" onPress={() => router.push('/crisis')} last />
        </Group>
        {signedIn && (
          <Button label="Gérer mes contacts de confiance" variant="quiet" compact onPress={() => router.push('/settings/contacts')} />
        )}
      </Step>

      <View style={{ marginTop: spacing.xxl }}>
        <Note>MoodBalance ne prévient jamais les secours à ta place : seul ton appel les joint. Les messages d’alerte vont uniquement aux personnes qui ont accepté de les recevoir.</Note>
      </View>
    </Screen>
  );
}
