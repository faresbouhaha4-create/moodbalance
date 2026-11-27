/** Types mirroring the backend Pydantic schemas (app/schemas). Keep in sync. */

export type UUID = string;
export type ISODate = string; // YYYY-MM-DD
export type ISODateTime = string;

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: 'bearer';
  access_token_expires_at: ISODateTime;
}

export interface Consent {
  consent_type: string;
  granted: boolean;
}

export interface User {
  id: UUID;
  email: string;
  display_name: string;
  is_admin: boolean;
  email_verified: boolean;
  created_at: ISODateTime;
}

export type HideableMetric = 'mood' | 'energy' | 'irritability' | 'stress' | 'sleep';

export interface Preferences {
  timezone: string;
  locale: string;
  mood_scale_labels: Record<string, string>;
  custom_emotions: string[];
  custom_factors: string[];
  hidden_metrics: HideableMetric[];
  goals: string[];
  reduce_motion: boolean;
  onboarding_completed: boolean;
}

export interface NotificationPrefs {
  enabled: boolean;
  paused_until: ISODate | null;
  quiet_hours_start: string | null;
  quiet_hours_end: string | null;
}

export interface Page<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface Emotion {
  name: string;
  intensity?: number | null;
}

export interface MoodEntryInput {
  mood: number;
  energy?: number | null;
  irritability?: number | null;
  stress?: number | null;
  factors: string[];
  note?: string | null;
  emotions: Emotion[];
  recorded_at?: ISODateTime;
}

export interface MoodEntry extends MoodEntryInput {
  id: UUID;
  recorded_at: ISODateTime;
  local_date: ISODate;
  created_at: ISODateTime;
}

export interface SleepInput {
  bedtime: ISODateTime;
  wake_time: ISODateTime;
  quality?: number | null;
  awakenings: number;
  comment?: string | null;
}

export interface SleepRecord extends SleepInput {
  id: UUID;
  sleep_date: ISODate;
  duration_minutes: number;
}

export interface SleepStats {
  period: 'day' | 'week' | 'month';
  start: ISODate;
  end: ISODate;
  nights_recorded: number;
  average_duration_minutes: number | null;
  average_quality: number | null;
  average_awakenings: number | null;
  shortest_minutes: number | null;
  longest_minutes: number | null;
  bedtime_variability_minutes: number | null;
  daily: { date: ISODate; minutes: number; quality: number | null; awakenings: number }[];
}

export interface Tag {
  id: UUID;
  name: string;
  color: string | null;
}

export interface JournalInput {
  title?: string | null;
  content: string;
  entry_date?: ISODate;
  emotions: string[];
  tags: string[];
  mood_entry_id?: UUID | null;
}

export interface JournalEntry extends Omit<JournalInput, 'tags'> {
  id: UUID;
  entry_date: ISODate;
  tags: Tag[];
  created_at: ISODateTime;
  updated_at: ISODateTime;
}

export interface DayPoint {
  date: ISODate;
  entries: number;
  mood?: number | null;
  energy?: number | null;
  irritability?: number | null;
  stress?: number | null;
  sleep_minutes?: number | null;
  sleep_quality?: number | null;
}

export interface Insight {
  id: string;
  title: string;
  text: string;
  basis: Record<string, unknown>;
  caution: string | null;
}

export interface MetricSummary {
  average: number | null;
  min: number | null;
  max: number | null;
  variability: number | null;
}

export interface AnalyticsOverview {
  start: ISODate;
  end: ISODate;
  hidden_metrics: HideableMetric[];
  summary: {
    days_in_period: number;
    days_with_mood: number;
    nights_with_sleep: number;
    mood?: MetricSummary;
    energy?: MetricSummary;
    irritability?: MetricSummary;
    stress?: MetricSummary;
    sleep?: { average_minutes: number | null; average_quality: number | null };
  };
  daily: DayPoint[];
  weekly: (Record<string, number | string | null> & { week: string; start: ISODate; days_tracked: number })[];
  insights: Insight[];
  enough_data: boolean;
  min_days_required: number;
}

export interface Dashboard {
  greeting: string;
  today: ISODate;
  hidden_metrics: HideableMetric[];
  checkins_today: { id: UUID; recorded_at: ISODateTime; mood: number; energy: number | null; stress: number | null }[];
  last_sleep: { id: UUID; sleep_date: ISODate; duration_minutes: number; quality: number | null; awakenings: number } | null;
  week: DayPoint[];
  journal: { entries_last_7_days: number; last_entry_date: ISODate | null };
  wellness: {
    sessions_last_7_days: number;
    recommended: { id: UUID; slug: string; title: string; category: ExerciseCategory; duration_minutes: number; reason: string } | null;
  };
  upcoming_reminders: { id: UUID; kind: ReminderKind; title: string; next_at: ISODateTime }[];
}

export type ExerciseCategory = 'breathing' | 'meditation' | 'mindfulness' | 'grounding' | 'relaxation' | 'sleep';

export interface Exercise {
  id: UUID;
  slug: string;
  title: string;
  description: string;
  category: ExerciseCategory;
  duration_minutes: number;
  steps: { text: string; seconds: number | null }[];
  breathing_pattern: { inhale: number; hold: number; exhale: number; hold_after: number } | null;
  completed_count: number;
  last_completed_at: ISODateTime | null;
}

export interface WellnessProgress {
  total_sessions: number;
  total_minutes: number;
  sessions_last_7_days: number;
  favourite_category: ExerciseCategory | null;
}

export type ResourceCategory =
  | 'understanding_cyclothymia'
  | 'mood_awareness'
  | 'emotional_wellbeing'
  | 'sleep_mental_wellness'
  | 'healthy_habits'
  | 'stress_management'
  | 'healthcare_communication';

export interface ResourceSummary {
  id: UUID;
  slug: string;
  title: string;
  summary: string;
  category: ResourceCategory;
  reading_minutes: number;
  review_status: 'draft' | 'pending_review' | 'approved';
  saved: boolean;
}

export interface Resource extends ResourceSummary {
  body: string;
  sources: { title: string; url: string }[];
  reviewed_by: string | null;
  reviewed_at: ISODateTime | null;
  updated_at: ISODateTime;
}

export type ReminderKind = 'mood_checkin' | 'sleep' | 'journal' | 'relaxation' | 'routine';

export interface ReminderInput {
  kind: ReminderKind;
  title: string;
  message?: string | null;
  time_of_day: string; // HH:MM[:SS]
  days_of_week: number[]; // ISO 1=Mon … 7=Sun
  enabled: boolean;
  paused_until?: ISODate | null;
}

export interface Reminder extends ReminderInput {
  id: UUID;
  message: string | null;
}

export type ReportSection = 'mood' | 'sleep' | 'trends' | 'entries_summary' | 'factors';

export interface ReportExport {
  id: UUID;
  period_start: ISODate;
  period_end: ISODate;
  sections: ReportSection[];
  file_size_bytes: number | null;
  created_at: ISODateTime;
}

export interface SessionInfo {
  id: UUID;
  device_name: string | null;
  created_at: ISODateTime;
  last_used_at: ISODateTime | null;
  current: boolean;
}

export interface CrisisResources {
  disclaimer: string;
  universal_guidance: string[];
  directories: { title: string; url: string }[];
  verified_contacts: { name: string; phone: string; source_url: string }[];
  verified_at: ISODate | null;
}
