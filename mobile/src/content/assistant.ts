import type { AssistantScope } from '@/api/types';

/** Conversation starters shown on the assistant home and in an empty conversation. */
export const STARTERS = [
  'Je ne me sens pas très bien aujourd’hui.',
  'J’ai du mal à comprendre ce que je ressens.',
  'Je traverse une période difficile.',
  'J’aimerais parler de ce qui me préoccupe.',
  'Mon sommeil a beaucoup changé ces derniers jours.',
];

/** What each consent category lets the assistant read, in the user's words. */
export const SCOPES: { key: AssistantScope; label: string; detail: string }[] = [
  { key: 'mood', label: 'Mes check-ins', detail: 'Moyennes d’humeur, d’énergie, de stress et d’irritabilité sur 14 jours, et le dernier check-in.' },
  { key: 'trends', label: 'Mes tendances', detail: 'Le sens général de l’humeur sur 14 jours (plus haute, plus basse, stable).' },
  { key: 'sleep', label: 'Mon sommeil', detail: 'Durée moyenne, nuits les plus courtes et longues, qualité ressentie sur 14 jours.' },
  { key: 'journal', label: 'Mon journal', detail: 'Des extraits de tes 3 dernières notes (titre et début du texte).' },
  { key: 'exercises', label: 'Mes exercices', detail: 'Les pratiques apaisantes faites ces 14 derniers jours.' },
];

export const SCOPE_LABEL: Record<AssistantScope, string> = {
  mood: 'tes check-ins',
  trends: 'tes tendances',
  sleep: 'ton sommeil',
  journal: 'ton journal',
  exercises: 'tes exercices',
};

/** Exercise slugs the assistant may suggest -> title shown on the chip. */
export const EXERCISE_TITLES: Record<string, string> = {
  'respiration-carree': 'Respiration carrée',
  'respiration-apaisante-4-6': 'Expiration longue',
  'ancrage-5-4-3-2-1': 'Ancrage 5-4-3-2-1',
  'scan-corporel-court': 'Scan corporel court',
  'pleine-conscience-une-minute': 'Une minute de pleine conscience',
  'relaxation-musculaire-progressive': 'Relaxation musculaire progressive',
  'rituel-du-soir': 'Rituel de préparation au sommeil',
  'observer-une-emotion': 'Accueillir une émotion',
};
