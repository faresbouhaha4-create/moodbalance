import { daysSummary, duration, minutesBetween, relativeDay, scaleLabel, toDayISO } from '@/utils/format';
import { normaliseNight } from '@/utils/sleep';
import { passwordIssues, validateEmail } from '@/utils/validation';

describe('format', () => {
  it('formats durations', () => {
    expect(duration(450)).toBe('7 h 30'); // non-breaking: never wraps mid-value
    expect(duration(480)).toBe('8 h');
    expect(duration(null)).toBe('—');
  });
  it('summarises reminder days', () => {
    expect(daysSummary([1, 2, 3, 4, 5, 6, 7])).toBe('Tous les jours');
    expect(daysSummary([1, 2, 3, 4, 5])).toBe('En semaine');
    expect(daysSummary([6, 7])).toBe('Le week-end');
  });
  it('relative days', () => {
    expect(relativeDay('2026-11-27', '2026-11-27')).toBe("Aujourd'hui");
    expect(relativeDay('2026-11-26', '2026-11-27')).toBe('Hier');
  });
  it('local ISO day has no UTC shift', () => {
    expect(toDayISO(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
  it('uses custom scale labels when provided', () => {
    expect(scaleLabel(0, {})).toBe('Très bas');
    expect(scaleLabel(0, { '0': 'Éteint·e' })).toBe('Éteint·e');
  });
});

describe('sleep night normalisation', () => {
  it('moves a bedtime after wake time to the previous evening', () => {
    const wake = new Date(2026, 10, 27, 7, 0);
    const bed = new Date(2026, 10, 27, 23, 0);
    const n = normaliseNight(bed, wake);
    expect(n.getDate()).toBe(26);
    expect(minutesBetween(n, wake)).toBe(480);
  });
  it('keeps the night within 24 h', () => {
    const wake = new Date(2026, 10, 27, 7, 0);
    const bed = new Date(2026, 10, 20, 23, 0);
    expect(minutesBetween(normaliseNight(bed, wake), wake)).toBeLessThanOrEqual(24 * 60);
  });
});

describe('validation mirrors backend rules', () => {
  it('email', () => {
    expect(validateEmail('')).toBeDefined();
    expect(validateEmail('a@b')).toBeDefined();
    expect(validateEmail('alex@example.com')).toBeUndefined();
  });
  it('password', () => {
    expect(passwordIssues('short1A')).toBeDefined();
    expect(passwordIssues('alllowercase1')).toBeDefined();
    expect(passwordIssues('NoDigitsHere')).toBeDefined();
    expect(passwordIssues('Sup3rSecretPass')).toBeUndefined();
  });
});
