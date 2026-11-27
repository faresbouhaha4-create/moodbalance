import type { Dimension, ExerciseCategory, ReminderKind, ResourceCategory } from '@/api/types';
import { colors } from '@/theme/tokens';

const WEEKDAYS_SHORT = ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'];
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

/** Parse a YYYY-MM-DD date as a *local* calendar day (no UTC shift). */
export function parseDay(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function toDayISO(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export const weekdayShort = (iso: string) => WEEKDAYS_SHORT[parseDay(iso).getDay()];
export const dayMonth = (iso: string) => {
  const d = parseDay(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

export function longDate(iso: string): string {
  const d = parseDay(iso);
  const full = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'][d.getDay()];
  return `${full} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function time(isoDateTime: string | Date): string {
  const d = typeof isoDateTime === 'string' ? new Date(isoDateTime) : isoDateTime;
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function duration(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined) return '—';
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
}

/** Minutes between two Date objects, crossing midnight correctly. */
export function minutesBetween(start: Date, end: Date): number {
  return Math.round((end.getTime() - start.getTime()) / 60000);
}

export function relativeDay(isoDate: string, today: string): string {
  const diff = Math.round((parseDay(today).getTime() - parseDay(isoDate).getTime()) / 86400000);
  if (diff === 0) return "Aujourd'hui";
  if (diff === 1) return 'Hier';
  if (diff < 7) return `Il y a ${diff} jours`;
  return dayMonth(isoDate);
}

export const EXERCISE_CATEGORY: Record<ExerciseCategory, { label: string; icon: 'leaf-outline' | 'flower-outline' | 'eye-outline' | 'footsteps-outline' | 'water-outline' | 'moon-outline' }> = {
  breathing: { label: 'Respiration', icon: 'leaf-outline' },
  meditation: { label: 'Méditation', icon: 'flower-outline' },
  mindfulness: { label: 'Pleine conscience', icon: 'eye-outline' },
  grounding: { label: 'Ancrage', icon: 'footsteps-outline' },
  relaxation: { label: 'Relaxation', icon: 'water-outline' },
  sleep: { label: 'Sommeil', icon: 'moon-outline' },
};

export const RESOURCE_CATEGORY: Record<ResourceCategory, string> = {
  understanding_cyclothymia: 'Comprendre les troubles bipolaires',
  mood_awareness: "Conscience de l'humeur",
  emotional_wellbeing: 'Bien-être émotionnel',
  sleep_mental_wellness: 'Sommeil et bien-être',
  healthy_habits: 'Habitudes saines',
  stress_management: 'Gestion du stress',
  healthcare_communication: 'Échanger avec les soignants',
};

export const REMINDER_KIND: Record<ReminderKind, { label: string; icon: 'happy-outline' | 'moon-outline' | 'book-outline' | 'leaf-outline' | 'repeat-outline' }> = {
  mood_checkin: { label: 'Check-in humeur', icon: 'happy-outline' },
  sleep: { label: 'Sommeil', icon: 'moon-outline' },
  journal: { label: 'Journal', icon: 'book-outline' },
  relaxation: { label: 'Relaxation', icon: 'leaf-outline' },
  routine: { label: 'Routine', icon: 'repeat-outline' },
};

export const ISO_DAYS = [
  { iso: 1, short: 'L', label: 'lundi' },
  { iso: 2, short: 'M', label: 'mardi' },
  { iso: 3, short: 'M', label: 'mercredi' },
  { iso: 4, short: 'J', label: 'jeudi' },
  { iso: 5, short: 'V', label: 'vendredi' },
  { iso: 6, short: 'S', label: 'samedi' },
  { iso: 7, short: 'D', label: 'dimanche' },
];

export function daysSummary(days: number[]): string {
  if (days.length === 7) return 'Tous les jours';
  if (days.length === 5 && [1, 2, 3, 4, 5].every((d) => days.includes(d))) return 'En semaine';
  if (days.length === 2 && days.includes(6) && days.includes(7)) return 'Le week-end';
  return days.map((d) => ISO_DAYS[d - 1].label.slice(0, 3)).join(', ');
}

export const DEFAULT_EMOTIONS = ['Calme', 'Joie', 'Gratitude', 'Fatigue', 'Tristesse', 'Anxiété', 'Agitation', 'Colère', 'Motivation', 'Confusion', 'Enthousiasme', 'Solitude'];
export const DEFAULT_FACTORS = ['Travail', 'Études', 'Famille', 'Relations', 'Sport', 'Sommeil', 'Alimentation', 'Sorties', 'Écrans', 'Santé', 'Météo', 'Argent'];

/** Default, neutral scale labels — personalisable in settings. */
export const DEFAULT_SCALE: Record<string, string> = { '0': 'Très bas', '3': 'Bas', '5': 'Neutre', '7': 'Haut', '10': 'Très haut' };

export function scaleLabel(value: number, custom: Record<string, string> | undefined): string | undefined {
  const labels = custom && Object.keys(custom).length ? custom : DEFAULT_SCALE;
  if (labels[String(value)]) return labels[String(value)];
  return undefined;
}

/** Every optional check-in dimension: neutral wording at both ends, its chart colour. */
export const DIMENSIONS: Record<Dimension, { label: string; low: string; high: string; color: string; hint: string }> = {
  energy: { label: 'Énergie', low: 'Très faible', high: 'Très élevée', color: colors.series.energy, hint: "Ton niveau d'énergie physique et mentale" },
  motivation: { label: 'Motivation', low: 'Aucune envie', high: 'Débordante', color: colors.series.motivation, hint: "L'envie de faire et d'entreprendre" },
  activity: { label: 'Activité', low: 'Au repos', high: 'Sans arrêt', color: colors.series.activity, hint: 'Ce que tu as fait aujourd’hui, en quantité' },
  stress: { label: 'Stress', low: 'Aucun', high: 'Intense', color: colors.series.stress, hint: 'La pression ressentie' },
  anxiety: { label: 'Anxiété', low: 'Aucune', high: 'Intense', color: colors.series.anxiety, hint: 'Inquiétude, tension intérieure' },
  irritability: { label: 'Irritabilité', low: 'Aucune', high: 'Intense', color: colors.series.irritability, hint: 'La facilité à être agacé·e' },
  agitation: { label: 'Agitation', low: 'Posé·e', high: 'Très agité·e', color: colors.series.agitation, hint: 'Difficulté à tenir en place' },
  impulsivity: { label: 'Impulsivité', low: 'Réfléchi·e', high: 'Très impulsif·ve', color: colors.series.impulsivity, hint: 'Agir ou dépenser sans y penser' },
};

export const DIMENSION_ORDER: Dimension[] = ['energy', 'motivation', 'activity', 'stress', 'anxiety', 'irritability', 'agitation', 'impulsivity'];

export function greeting(d = new Date()): string {
  const h = d.getHours();
  if (h >= 5 && h < 12) return 'Bonjour';
  if (h >= 12 && h < 18) return 'Bon après-midi';
  return 'Bonsoir';
}
