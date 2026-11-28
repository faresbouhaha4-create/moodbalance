import { QueryClient } from '@tanstack/react-query';

import { ApiError } from '@/api/client';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (count, error) => !(error instanceof ApiError && error.status >= 400 && error.status < 500) && count < 2,
    },
  },
});

/** Query keys in one place so mutations invalidate consistently. */
export const qk = {
  dashboard: ['dashboard'] as const,
  me: ['me'] as const,
  preferences: ['preferences'] as const,
  notificationPrefs: ['notification-prefs'] as const,
  mood: ['mood'] as const,
  sleep: ['sleep'] as const,
  sleepStats: (p: string) => ['sleep', 'stats', p] as const,
  journal: ['journal'] as const,
  tags: ['journal', 'tags'] as const,
  analytics: (days: number) => ['analytics', days] as const,
  exercises: ['exercises'] as const,
  progress: ['wellness-progress'] as const,
  resources: ['resources'] as const,
  reminders: ['reminders'] as const,
  reports: ['reports'] as const,
  sessions: ['sessions'] as const,
  supportPlan: ['support-plan'] as const,
  crisis: (country: string | null) => ['crisis', country ?? 'none'] as const,
  crisisCountries: ['crisis-countries'] as const,
  sosContacts: ['sos', 'contacts'] as const,
  assistantStatus: ['assistant', 'status'] as const,
  assistantSettings: ['assistant', 'settings'] as const,
  assistantConversations: ['assistant', 'conversations'] as const,
  assistantConversation: (id: string) => ['assistant', 'conversation', id] as const,
  sosAlert: (id: string) => ['sos', 'alert', id] as const,
};

/** After any tracking change, the dashboard and analytics are stale. */
export function invalidateTracking() {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: qk.dashboard }),
    queryClient.invalidateQueries({ queryKey: ['analytics'] }),
  ]);
}
