import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router as mockRouter } from 'expo-router';

import { supportPlanApi } from '@/api/endpoints';
import SupportPlanScreen from '@/app/plan';
import { UsualComparison, WeekStrip } from '@/components/charts/Charts';
import { DayArc } from '@/components/charts/DayArc';
import { queryClient } from '@/state/queryClient';
import { levelColor } from '@/theme/tokens';

jest.mock('expo-router', () => ({
  router: { replace: jest.fn(), back: jest.fn(), push: jest.fn(), canGoBack: jest.fn(() => true) },
  useLocalSearchParams: () => ({}),
}));
jest.mock('@/api/endpoints', () => ({
  supportPlanApi: { get: jest.fn(), save: jest.fn(), remove: jest.fn() },
}));

afterAll(() => queryClient.clear());
beforeEach(() => {
  jest.clearAllMocks();
  queryClient.clear();
});

const at = (h: number, m: number) => {
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d.toISOString();
};

describe('DayArc', () => {
  it('describes the day for screen readers, in order, with values and times', async () => {
    await render(<DayArc checkins={[{ id: 'b', recorded_at: at(13, 30), mood: 6 }, { id: 'a', recorded_at: at(9, 10), mood: 5 }]} />);
    expect(screen.getByLabelText("Aujourd'hui, 2 check-ins : humeur 5 à 09:10, humeur 6 à 13:30.")).toBeTruthy();
  });

  it('says so when nothing has been recorded yet', async () => {
    await render(<DayArc checkins={[]} />);
    expect(screen.getByLabelText("Aujourd'hui, pas encore de check-in.")).toBeTruthy();
  });
});

describe('WeekStrip', () => {
  it('labels every day, including days without a check-in (never colour alone)', async () => {
    await render(
      <WeekStrip
        today="2026-11-27"
        days={[
          { date: '2026-11-26', mood: 7, entries: 1 },
          { date: '2026-11-27', mood: null, entries: 0 },
        ]}
      />,
    );
    expect(screen.getByLabelText('jeu : humeur moyenne 7')).toBeTruthy();
    expect(screen.getByLabelText('ven : pas de check-in')).toBeTruthy();
  });
});

describe('UsualComparison', () => {
  it('states the comparison in words and numbers', async () => {
    await render(<UsualComparison rows={[{ metric: 'sleep', unit: 'minutes', recent: 300, usual: 480, difference: -180, notable: true }]} />);
    expect(screen.getByLabelText("Sommeil : 5 h ces 7 jours, 8 h d'habitude, plus court que d’habitude")).toBeTruthy();
  });
});

describe('levelColor', () => {
  it('goes from shade to light without any red/green verdict', () => {
    expect(levelColor(0)).toBe('#5B6AA6');
    expect(levelColor(10)).toBe('#D49A3A');
    expect(levelColor(null)).toBe('transparent');
  });
});

describe('Support plan journey', () => {
  it('saves only what the person wrote', async () => {
    (supportPlanApi.get as jest.Mock).mockResolvedValue({
      exists: false,
      updated_at: null,
      warning_signs: null,
      helpful_actions: null,
      trusted_contacts: null,
      care_agreements: null,
      reminders_to_self: null,
    });
    (supportPlanApi.save as jest.Mock).mockResolvedValue({ exists: true });
    await render(
      <QueryClientProvider client={queryClient}>
        <SupportPlanScreen />
      </QueryClientProvider>,
    );
    const field = await screen.findByLabelText('Mes signes à surveiller');
    expect(screen.getByLabelText('Enregistrer').props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(field, 'Je dors moins de 5 h');
    await fireEvent.press(screen.getByLabelText('Enregistrer'));
    await waitFor(() => expect(supportPlanApi.save).toHaveBeenCalled());
    expect((supportPlanApi.save as jest.Mock).mock.calls[0][0]).toMatchObject({ warning_signs: 'Je dors moins de 5 h', helpful_actions: '' });
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
  });
});
