import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { ApiError } from '@/api/client';
import { sosApi } from '@/api/endpoints';
import type { SosChannel, TrustedContact, TrustedContactInput } from '@/api/types';
import { Button, Chip, ErrorState, Group, LoadingState, Note, Row, Screen, Section, Segmented, Text, TextField, toast } from '@/components/ui';
import { queryClient, qk } from '@/state/queryClient';
import { colors, spacing } from '@/theme/tokens';

const CONSENT: Record<TrustedContact['consent_status'], string> = {
  pending: 'Invitation envoyée — en attente de son accord',
  accepted: 'A accepté : sera prévenu·e si tu demandes de l’aide',
  declined: 'A refusé de recevoir des alertes',
  revoked: 'A retiré son accord',
};

const EMPTY: TrustedContactInput = { kind: 'person', name: '', relationship_label: '', phone: '', email: '', channels: ['sms'] };

/** Trusted people and the doctor, alerted only after they accept through a link. */
export default function Contacts() {
  const q = useQuery({ queryKey: qk.sosContacts, queryFn: sosApi.contacts });
  const [form, setForm] = useState<TrustedContactInput | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: qk.sosContacts });

  const add = useMutation({
    mutationFn: (body: TrustedContactInput) => sosApi.addContact(body),
    onSuccess: (c) => {
      setForm(null);
      refresh();
      toast.success(c.consent_sent_at ? `Invitation envoyée à ${c.name}` : `${c.name} ajouté·e — l’invitation n’a pas pu partir, réessaie plus tard`);
    },
  });
  const invite = useMutation({ mutationFn: sosApi.resendInvitation, onSuccess: refresh });
  const remove = useMutation({ mutationFn: sosApi.removeContact, onSuccess: refresh });

  const toggleChannel = (ch: SosChannel) =>
    form && setForm({ ...form, channels: form.channels.includes(ch) ? form.channels.filter((c) => c !== ch) : [...form.channels, ch] });

  return (
    <Screen back title="Contacts de confiance" subtitle="Les personnes à prévenir si tu demandes de l’aide.">
      <Note>
        Chaque personne reçoit d’abord une invitation et doit accepter. Elle n’a jamais accès à tes données. Une alerte n’est envoyée que lorsque tu appuies toi-même sur le bouton. Ces messages ne préviennent pas les secours.
      </Note>

      <Section title="Mes contacts">
        {q.isPending ? (
          <LoadingState lines={2} />
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={q.refetch} />
        ) : q.data.length === 0 ? (
          <Text muted>Aucun contact pour l’instant.</Text>
        ) : (
          <Group>
            {q.data.map((c, i) => (
              <Row
                key={c.id}
                icon={c.kind === 'professional' ? 'medkit-outline' : 'person-outline'}
                title={`${c.name}${c.relationship_label ? ` · ${c.relationship_label}` : ''}`}
                subtitle={CONSENT[c.consent_status]}
                onPress={() =>
                  Alert.alert(c.name, CONSENT[c.consent_status], [
                    { text: 'Annuler', style: 'cancel' },
                    ...(c.consent_status !== 'accepted' && c.consent_status !== 'revoked' ? [{ text: 'Renvoyer l’invitation', onPress: () => invite.mutate(c.id) }] : []),
                    { text: 'Supprimer', style: 'destructive' as const, onPress: () => remove.mutate(c.id) },
                  ])
                }
                last={i === q.data.length - 1}
              />
            ))}
          </Group>
        )}
      </Section>

      {form ? (
        <Section title="Ajouter un contact">
          <View style={{ gap: spacing.md }}>
            <Segmented
              label="Type de contact"
              options={[
                { value: 'person', label: 'Un·e proche' },
                { value: 'professional', label: 'Mon médecin / soignant' },
              ]}
              value={form.kind}
              onChange={(kind) => setForm({ ...form, kind })}
            />
            <TextField label="Prénom ou nom" value={form.name} onChangeText={(name) => setForm({ ...form, name })} autoComplete="name" />
            <TextField
              label="Lien (facultatif)"
              placeholder={form.kind === 'professional' ? 'psychiatre, médecin traitant…' : 'sœur, ami…'}
              value={form.relationship_label ?? ''}
              onChangeText={(relationship_label) => setForm({ ...form, relationship_label })}
            />
            <TextField label="Téléphone (avec l’indicatif)" placeholder="+216 20 123 456" keyboardType="phone-pad" value={form.phone ?? ''} onChangeText={(phone) => setForm({ ...form, phone })} />
            <TextField label="Email (facultatif)" keyboardType="email-address" autoCapitalize="none" value={form.email ?? ''} onChangeText={(email) => setForm({ ...form, email })} />
            <Text variant="smallStrong">Prévenir par</Text>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <Chip label="SMS" selected={form.channels.includes('sms')} onPress={() => toggleChannel('sms')} />
              <Chip label="Email" selected={form.channels.includes('email')} onPress={() => toggleChannel('email')} />
            </View>
            {add.isError && (
              <Text variant="small" color={colors.danger} accessibilityRole="alert">
                {add.error instanceof ApiError ? add.error.message : 'L’ajout a échoué. Vérifie ta connexion.'}
              </Text>
            )}
            <Button
              label="Envoyer l’invitation"
              disabled={!form.name.trim() || form.channels.length === 0}
              loading={add.isPending}
              onPress={() => add.mutate({ ...form, phone: form.phone || null, email: form.email || null, relationship_label: form.relationship_label || null })}
            />
            <Button label="Annuler" variant="quiet" onPress={() => setForm(null)} />
          </View>
        </Section>
      ) : (
        <Button label="Ajouter un contact" icon="person-add-outline" variant="secondary" onPress={() => setForm(EMPTY)} style={{ marginTop: spacing.xl }} />
      )}
    </Screen>
  );
}
