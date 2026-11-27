import { api, request } from './client';
import type {
  AnalyticsOverview,
  Consent,
  CrisisResources,
  Dashboard,
  Exercise,
  JournalEntry,
  JournalInput,
  MoodEntry,
  MoodEntryInput,
  NotificationPrefs,
  Page,
  Preferences,
  Reminder,
  ReminderInput,
  ReportExport,
  ReportSection,
  Resource,
  ResourceSummary,
  SessionInfo,
  SleepInput,
  SleepRecord,
  SleepStats,
  Tag,
  TokenPair,
  User,
  WellnessProgress,
} from './types';

export const authApi = {
  register: (body: {
    email: string;
    password: string;
    display_name: string;
    timezone: string;
    locale: string;
    consents: Consent[];
    device_name?: string;
  }) => api.post<TokenPair>('/auth/register', body, false),
  login: (email: string, password: string, device_name?: string) =>
    api.post<TokenPair>('/auth/login', { email, password, device_name }, false),
  logout: () => api.post<{ detail: string }>('/auth/logout'),
  logoutAll: () => api.post<{ detail: string }>('/auth/logout-all'),
  forgotPassword: (email: string) => api.post<{ detail: string }>('/auth/forgot-password', { email }, false),
  resetPassword: (token: string, new_password: string) =>
    api.post<{ detail: string }>('/auth/reset-password', { token, new_password }, false),
  changePassword: (current_password: string, new_password: string) =>
    api.post<{ detail: string }>('/auth/change-password', { current_password, new_password }),
  requestEmailCode: () => api.post<{ detail: string }>('/auth/verify-email/request'),
  confirmEmail: (code: string) => api.post<{ detail: string }>('/auth/verify-email/confirm', { code }),
};

export const meApi = {
  get: () => api.get<User>('/me'),
  update: (body: { display_name: string }) => api.patch<User>('/me', body),
  delete: (password: string) => api.delete<{ detail: string }>('/me', { password }),
  export: () => api.get<Record<string, unknown>>('/me/export'),
  preferences: () => api.get<Preferences>('/me/preferences'),
  updatePreferences: (body: Partial<Preferences>) => api.patch<Preferences>('/me/preferences', body),
  notificationPrefs: () => api.get<NotificationPrefs>('/me/notification-preferences'),
  updateNotificationPrefs: (body: Partial<NotificationPrefs> & { clear_pause?: boolean }) =>
    api.patch<NotificationPrefs>('/me/notification-preferences', body),
  consents: () => api.get<(Consent & { version: string; created_at: string })[]>('/me/consents'),
  recordConsent: (body: Consent) => api.post('/me/consents', body),
  sessions: () => api.get<SessionInfo[]>('/me/sessions'),
  revokeSession: (id: string) => api.delete(`/me/sessions/${id}`),
};

export const moodApi = {
  list: (q: { start?: string; end?: string; limit?: number; offset?: number } = {}) =>
    api.get<Page<MoodEntry>>('/mood-entries', q),
  get: (id: string) => api.get<MoodEntry>(`/mood-entries/${id}`),
  create: (body: MoodEntryInput) => api.post<MoodEntry>('/mood-entries', body),
  update: (id: string, body: Partial<MoodEntryInput>) => api.patch<MoodEntry>(`/mood-entries/${id}`, body),
  remove: (id: string) => api.delete(`/mood-entries/${id}`),
};

export const sleepApi = {
  list: (q: { start?: string; end?: string; limit?: number; offset?: number } = {}) =>
    api.get<Page<SleepRecord>>('/sleep-records', q),
  get: (id: string) => api.get<SleepRecord>(`/sleep-records/${id}`),
  stats: (period: SleepStats['period']) => api.get<SleepStats>('/sleep-records/stats', { period }),
  create: (body: SleepInput) => api.post<SleepRecord>('/sleep-records', body),
  update: (id: string, body: SleepInput) => api.put<SleepRecord>(`/sleep-records/${id}`, body),
  remove: (id: string) => api.delete(`/sleep-records/${id}`),
};

export const journalApi = {
  list: (q: { q?: string; tag?: string; limit?: number; offset?: number } = {}) =>
    api.get<Page<JournalEntry>>('/journal/entries', q),
  get: (id: string) => api.get<JournalEntry>(`/journal/entries/${id}`),
  create: (body: JournalInput) => api.post<JournalEntry>('/journal/entries', body),
  update: (id: string, body: Partial<JournalInput> & { unlink_mood?: boolean }) =>
    api.patch<JournalEntry>(`/journal/entries/${id}`, body),
  remove: (id: string) => api.delete(`/journal/entries/${id}`),
  tags: () => api.get<Tag[]>('/journal/tags'),
  removeTag: (id: string) => api.delete(`/journal/tags/${id}`),
};

export const insightsApi = {
  dashboard: () => api.get<Dashboard>('/dashboard'),
  overview: (days: number) => api.get<AnalyticsOverview>('/analytics/overview', { days }),
  reportPdf: (body: { start: string; end: string; sections: ReportSection[]; include_notes: boolean }) =>
    request<ArrayBuffer>('/reports/pdf', { method: 'POST', body, raw: true }),
  reportHistory: () => api.get<ReportExport[]>('/reports/history'),
};

export const wellnessApi = {
  exercises: (category?: string) => api.get<Exercise[]>('/wellness/exercises', { category }),
  exercise: (slug: string) => api.get<Exercise>(`/wellness/exercises/${slug}`),
  complete: (slug: string, duration_seconds: number) =>
    api.post(`/wellness/exercises/${slug}/complete`, { duration_seconds }),
  progress: () => api.get<WellnessProgress>('/wellness/progress'),
};

export const resourcesApi = {
  list: (q: { category?: string; saved?: boolean; q?: string } = {}) => api.get<ResourceSummary[]>('/resources', q),
  get: (slug: string) => api.get<Resource>(`/resources/${slug}`),
  save: (slug: string) => api.put(`/resources/${slug}/save`),
  unsave: (slug: string) => api.delete(`/resources/${slug}/save`),
};

export const remindersApi = {
  list: () => api.get<Reminder[]>('/reminders'),
  templates: () => api.get<Record<string, { title: string; message: string }>>('/reminders/templates'),
  create: (body: ReminderInput) => api.post<Reminder>('/reminders', body),
  update: (id: string, body: Partial<ReminderInput> & { clear_pause?: boolean }) =>
    api.patch<Reminder>(`/reminders/${id}`, body),
  remove: (id: string) => api.delete(`/reminders/${id}`),
};

export const safetyApi = {
  crisis: (country?: string) => request<CrisisResources>('/safety/crisis-resources', { query: { country }, auth: false }),
};
