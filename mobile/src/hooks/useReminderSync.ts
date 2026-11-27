import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { meApi, remindersApi } from '@/api/endpoints';
import { cancelAllNotifications, syncReminderNotifications } from '@/services/notifications';
import { qk } from '@/state/queryClient';

/** Keeps local notifications in sync with the reminders stored on the server. */
export function useReminderSync(enabled: boolean) {
  const reminders = useQuery({ queryKey: qk.reminders, queryFn: remindersApi.list, enabled });
  const prefs = useQuery({ queryKey: qk.notificationPrefs, queryFn: meApi.notificationPrefs, enabled });

  useEffect(() => {
    if (!enabled) {
      cancelAllNotifications().catch(() => undefined);
      return;
    }
    if (reminders.data && prefs.data) {
      syncReminderNotifications(reminders.data, prefs.data).catch(() => undefined);
    }
  }, [enabled, reminders.data, prefs.data]);

  useEffect(() => {
    if (!enabled) return;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        reminders.refetch();
        prefs.refetch();
      }
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);
}
