import { useMutation, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';

import { supportPlanApi } from '@/api/endpoints';
import type { SupportPlanFields } from '@/api/types';
import { Button, ErrorState, LoadingState, Note, Screen, TextField, toast } from '@/components/ui';
import { qk, queryClient } from '@/state/queryClient';
import { spacing } from '@/theme/tokens';

const FIELDS: { key: keyof SupportPlanFields; label: string; hint: string; placeholder: string }[] = [
  {
    key: 'warning_signs',
    label: 'Mes signes à surveiller',
    hint: 'Ce que tu as appris à remarquer quand quelque chose change pour toi.',
    placeholder: 'Ex. : je dors moins sans être fatigué·e, je dépense plus, je m’isole…',
  },
  {
    key: 'helpful_actions',
    label: 'Ce qui m’aide',
    hint: 'Routines, lieux, activités, ce qu’il vaut mieux éviter.',
    placeholder: 'Ex. : garder des horaires réguliers, marcher le soir, couper les écrans…',
  },
  {
    key: 'trusted_contacts',
    label: 'Personnes de confiance',
    hint: 'Qui contacter et comment. Ces informations restent chiffrées.',
    placeholder: 'Ex. : Sami (frère), à appeler le soir…',
  },
  {
    key: 'care_agreements',
    label: 'Convenu avec mon soignant',
    hint: 'Ce que tu as décidé avec ton ou ta professionnel·le de santé : qui appeler, à quel moment.',
    placeholder: 'Ex. : appeler le cabinet si mon sommeil reste court plus de trois nuits…',
  },
  {
    key: 'reminders_to_self',
    label: 'Ce que j’ai envie de me rappeler',
    hint: 'Des mots à relire dans un moment difficile.',
    placeholder: 'Ex. : ça passe, j’ai déjà traversé ça…',
  },
];

const EMPTY: SupportPlanFields = { warning_signs: '', helpful_actions: '', trusted_contacts: '', care_agreements: '', reminders_to_self: '' };

export default function SupportPlanScreen() {
  const q = useQuery({ queryKey: qk.supportPlan, queryFn: supportPlanApi.get });
  const [form, setForm] = useState<SupportPlanFields>(EMPTY);

  useEffect(() => {
    if (q.data) setForm(Object.fromEntries(FIELDS.map((f) => [f.key, q.data[f.key] ?? ''])) as unknown as SupportPlanFields);
  }, [q.data]);

  const save = useMutation({
    mutationFn: () => supportPlanApi.save(form),
    onSuccess: (plan) => {
      queryClient.setQueryData(qk.supportPlan, plan);
      toast.success('Plan enregistré');
      router.back();
    },
    onError: toast.error,
  });
  const remove = useMutation({
    mutationFn: supportPlanApi.remove,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: qk.supportPlan });
      toast.success('Plan supprimé');
      router.back();
    },
    onError: toast.error,
  });

  if (q.isPending)
    return (
      <Screen back title="Mon plan de soutien">
        <LoadingState />
      </Screen>
    );
  if (q.isError)
    return (
      <Screen back title="Mon plan de soutien">
        <ErrorState error={q.error} onRetry={q.refetch} />
      </Screen>
    );

  const empty = FIELDS.every((f) => !(form[f.key] ?? '').trim());
  return (
    <Screen back title="Mon plan de soutien" footer={<Button label="Enregistrer" onPress={() => save.mutate()} loading={save.isPending} disabled={empty && !q.data.exists} />}>
      <Note icon="lock-closed-outline">
        Ce plan est chiffré, visible par toi seul·e, et n’est jamais analysé. Remplis seulement ce qui te parle : tout est facultatif.
      </Note>
      <View style={{ gap: spacing.xl, marginTop: spacing.md }}>
        {FIELDS.map((f) => (
          <TextField
            key={f.key}
            label={f.label}
            hint={f.hint}
            placeholder={f.placeholder}
            value={form[f.key] ?? ''}
            onChangeText={(v) => setForm((cur) => ({ ...cur, [f.key]: v }))}
            multiline
            maxLength={4000}
          />
        ))}
      </View>
      {q.data.exists && (
        <Button
          label="Supprimer mon plan"
          variant="danger"
          loading={remove.isPending}
          style={{ marginTop: spacing.xxxl }}
          onPress={() =>
            Alert.alert('Supprimer ton plan de soutien ?', 'Son contenu sera définitivement effacé.', [
              { text: 'Annuler', style: 'cancel' },
              { text: 'Supprimer', style: 'destructive', onPress: () => remove.mutate() },
            ])
          }
        />
      )}
    </Screen>
  );
}
