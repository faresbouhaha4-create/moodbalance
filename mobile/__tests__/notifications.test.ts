import type { NotificationPrefs, Reminder } from '@/api/types';
import { isoToExpoWeekday, planNotifications } from '@/services/notifications';

const base: Reminder = {
  id: 'r1',
  kind: 'journal',
  title: 'Journal',
  message: 'Un moment pour toi',
  time_of_day: '20:30:00',
  days_of_week: [1, 3, 5],
  enabled: true,
  paused_until: null,
};
const prefs: NotificationPrefs = { enabled: true, paused_until: null, quiet_hours_start: null, quiet_hours_end: null };
const now = new Date(2026, 10, 25, 12, 0); // Wednesday

describe('planNotifications', () => {
  it('maps ISO weekdays to Expo weekdays (Sunday = 1)', () => {
    expect(isoToExpoWeekday(1)).toBe(2);
    expect(isoToExpoWeekday(7)).toBe(1);
  });

  it('schedules one weekly trigger per selected day', () => {
    const plans = planNotifications([base], prefs, now);
    expect(plans).toHaveLength(3);
    expect(plans.map((p) => (p.trigger as { weekday: number }).weekday)).toEqual([2, 4, 6]);
    expect(plans[0].trigger).toMatchObject({ hour: 20, minute: 30 });
  });

  it('schedules nothing when notifications are globally disabled or reminder off', () => {
    expect(planNotifications([base], { ...prefs, enabled: false }, now)).toEqual([]);
    expect(planNotifications([{ ...base, enabled: false }], prefs, now)).toEqual([]);
  });

  it('skips the paused period and uses dated triggers after it', () => {
    const plans = planNotifications([{ ...base, paused_until: '2026-11-30' }], prefs, now);
    expect(plans.length).toBeGreaterThan(0);
    for (const p of plans) {
      const d = (p.trigger as { date: Date }).date;
      expect(d > new Date(2026, 10, 30, 23, 59)).toBe(true);
    }
  });

  it('respects quiet hours', () => {
    expect(planNotifications([base], { ...prefs, quiet_hours_start: '20:00', quiet_hours_end: '07:00' }, now)).toEqual([]);
  });
});
