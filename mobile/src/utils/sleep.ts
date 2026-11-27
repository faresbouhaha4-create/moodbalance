import { minutesBetween } from './format';

/** If the chosen bedtime is after the wake time, the user means the evening before.
 *  Result is always within the 24 h preceding the wake time. */
export function normaliseNight(bed: Date, wake: Date): Date {
  const b = new Date(bed);
  while (b >= wake) b.setDate(b.getDate() - 1);
  while (minutesBetween(b, wake) > 24 * 60) b.setDate(b.getDate() + 1);
  return b;
}
