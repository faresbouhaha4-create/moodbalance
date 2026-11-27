/**
 * Local notification scheduling for reminders.
 *
 * The server stores reminders (source of truth, synced across devices); each device
 * schedules them locally so they work offline and nothing about the user's wellbeing
 * transits through a third-party push service.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { NotificationPrefs, Reminder } from '@/api/types';
import { toDayISO } from '@/utils/format';

const CHANNEL = 'reminders';
const MAX_SCHEDULED = 60; // iOS keeps at most 64 pending local notifications

/** Call once at app start. */
export function configureNotifications() {
  if (Platform.OS === "web") return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false, // calm by default
      shouldSetBadge: false,
    }),
  });
}

export async function ensurePermission(ask: boolean): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Rappels',
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: null,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted || !ask) return current.granted;
  const res = await Notifications.requestPermissionsAsync();
  return res.granted;
}

/** ISO weekday (1 = Monday … 7 = Sunday) → Expo weekday (1 = Sunday … 7 = Saturday). */
export const isoToExpoWeekday = (iso: number) => (iso % 7) + 1;

function parseTime(t: string) {
  const [h, m] = t.split(':').map(Number);
  return { hour: h, minute: m };
}

function inQuietHours(t: string, prefs: NotificationPrefs | null): boolean {
  if (!prefs?.quiet_hours_start || !prefs.quiet_hours_end) return false;
  const v = t.slice(0, 5);
  const s = prefs.quiet_hours_start.slice(0, 5);
  const e = prefs.quiet_hours_end.slice(0, 5);
  return s <= e ? v >= s && v < e : v >= s || v < e;
}

export interface PlannedNotification {
  reminderId: string;
  title: string;
  body: string;
  trigger: Notifications.NotificationTriggerInput;
}

/** Pure planning step (unit-tested): what should be scheduled right now. */
export function planNotifications(reminders: Reminder[], prefs: NotificationPrefs | null, now = new Date()): PlannedNotification[] {
  if (prefs && !prefs.enabled) return [];
  const today = toDayISO(now);
  const globalPause = prefs?.paused_until && prefs.paused_until >= today ? prefs.paused_until : null;
  const plans: PlannedNotification[] = [];
  for (const r of reminders) {
    if (!r.enabled || inQuietHours(r.time_of_day, prefs)) continue;
    const { hour, minute } = parseTime(r.time_of_day);
    const pause = [globalPause, r.paused_until && r.paused_until >= today ? r.paused_until : null].filter(Boolean).sort().at(-1) ?? null;
    const base = { reminderId: r.id, title: r.title, body: r.message ?? '' };
    if (!pause) {
      for (const iso of r.days_of_week) {
        plans.push({ ...base, trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: isoToExpoWeekday(iso), hour, minute, channelId: CHANNEL } });
      }
    } else {
      // During a pause, schedule individual dates for the 2 weeks after it ends; re-synced at every app launch.
      for (let i = 0; i < 21; i++) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, hour, minute);
        const isoDay = ((d.getDay() + 6) % 7) + 1;
        if (toDayISO(d) <= pause || !r.days_of_week.includes(isoDay) || d <= now) continue;
        plans.push({ ...base, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: d, channelId: CHANNEL } });
      }
    }
  }
  return plans.slice(0, MAX_SCHEDULED);
}

export async function syncReminderNotifications(reminders: Reminder[], prefs: NotificationPrefs | null): Promise<number> {
  if (Platform.OS === 'web') return 0;
  await Notifications.cancelAllScheduledNotificationsAsync();
  const plans = planNotifications(reminders, prefs);
  if (!plans.length || !(await ensurePermission(false))) return 0;
  for (const p of plans) {
    await Notifications.scheduleNotificationAsync({
      content: { title: p.title, body: p.body, data: { reminderId: p.reminderId } },
      trigger: p.trigger,
    });
  }
  return plans.length;
}

export async function cancelAllNotifications() {
  if (Platform.OS !== 'web') await Notifications.cancelAllScheduledNotificationsAsync();
}
