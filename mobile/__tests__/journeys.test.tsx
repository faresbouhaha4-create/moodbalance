/**
 * User-journey tests: full screens rendered with the real components, state and
 * React Query; only the network layer (endpoints) and navigation are mocked.
 */
import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { router as mockRouter } from 'expo-router';

import { ApiError } from '@/api/client';
import { authApi, meApi, moodApi } from '@/api/endpoints';
import Login from '@/app/(public)/login';
import MoodCheckIn from '@/app/mood/new';
import VerifyEmail from '@/app/settings/verify-email';
import { ToastHost } from '@/components/ui';
import { useAuth } from '@/state/auth';
import { queryClient } from '@/state/queryClient';

// The factory runs before module-level code, so the mock router is created inside it.
jest.mock('expo-router', () => ({
  router: { replace: jest.fn(), back: jest.fn(), push: jest.fn(), canGoBack: jest.fn(() => true) },
  useLocalSearchParams: () => ({}),
}));
jest.mock('expo-device', () => ({ modelName: 'Test phone' }));
jest.mock('@/api/endpoints', () => ({
  authApi: { login: jest.fn(), logout: jest.fn(), requestEmailCode: jest.fn(), confirmEmail: jest.fn() },
  meApi: { preferences: jest.fn(), get: jest.fn() },
  moodApi: { create: jest.fn(), update: jest.fn(), get: jest.fn(), remove: jest.fn() },
}));

const PREFS = {
  timezone: 'Africa/Tunis',
  locale: 'fr',
  mood_scale_labels: {},
  custom_emotions: ['Agité·e'],
  custom_factors: [],
  hidden_metrics: ['irritability'],
  goals: [],
  reduce_motion: true,
  onboarding_completed: true,
  checkin_dimensions: ['energy', 'stress', 'irritability', 'activity'],
};

function renderScreen(ui: ReactElement) {
  return render(
    <QueryClientProvider client={queryClient}>
      {ui}
      <ToastHost />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  queryClient.clear();
  (meApi.preferences as jest.Mock).mockResolvedValue(PREFS);
  useAuth.setState({ status: 'signedOut', access: null, refresh: null });
});

// React Query keeps 5-minute GC timers: clear them so Jest can exit promptly.
afterAll(() => queryClient.clear());

describe('Login journey', () => {
  it('validates the form before calling the API', async () => {
    await renderScreen(<Login />);
    await fireEvent.press(screen.getByLabelText('Se connecter'));
    expect(await screen.findByText('Indique ton adresse email.')).toBeTruthy();
    expect(authApi.login).not.toHaveBeenCalled();
  });

  it('signs in, stores the session and goes home', async () => {
    (authApi.login as jest.Mock).mockResolvedValue({ access_token: 'a', refresh_token: 'r', token_type: 'bearer', access_token_expires_at: '' });
    await renderScreen(<Login />);
    await fireEvent.changeText(screen.getByLabelText('Email'), ' alex@example.com ');
    await fireEvent.changeText(screen.getByLabelText('Mot de passe'), 'Sup3rSecretPass');
    await fireEvent.press(screen.getByLabelText('Se connecter'));
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith('/'));
    expect(authApi.login).toHaveBeenCalledWith('alex@example.com', 'Sup3rSecretPass', 'Test phone');
    expect(useAuth.getState().status).toBe('signedIn');
  });

  it('shows the server message on wrong credentials', async () => {
    (authApi.login as jest.Mock).mockRejectedValue(new ApiError(401, 'Email ou mot de passe incorrect'));
    await renderScreen(<Login />);
    await fireEvent.changeText(screen.getByLabelText('Email'), 'alex@example.com');
    await fireEvent.changeText(screen.getByLabelText('Mot de passe'), 'nope');
    await fireEvent.press(screen.getByLabelText('Se connecter'));
    expect((await screen.findAllByText('Email ou mot de passe incorrect')).length).toBeGreaterThan(0);
    expect(useAuth.getState().status).toBe('signedOut');
  });
});

describe('Mood check-in journey', () => {
  it('requires a mood, hides masked metrics, and saves the entry', async () => {
    (moodApi.create as jest.Mock).mockResolvedValue({ id: 'm1' });
    await renderScreen(<MoodCheckIn />);

    // Save is disabled until a mood is chosen
    const save = screen.getByLabelText('Choisis ton humeur');
    expect(save.props.accessibilityState.disabled).toBe(true);

    // Express by default: details stay folded until asked for
    expect(screen.queryByLabelText('Stress')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Ajouter des détails'));

    // Preferences load: chosen dimensions appear, irritability is hidden, custom emotion is offered
    expect(await screen.findByLabelText('Agité·e')).toBeTruthy();
    expect(screen.getByLabelText('Activité')).toBeTruthy();
    expect(screen.queryByLabelText('Irritabilité')).toBeNull();

    // From "not set", the first screen-reader adjustment lands mid-scale (5), the next moves by one
    await fireEvent(screen.getByLabelText('Humeur'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    await fireEvent(screen.getByLabelText('Humeur'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    await fireEvent(screen.getByLabelText('Stress'), 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    await fireEvent(screen.getByLabelText('Stress'), 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    await fireEvent.press(screen.getByLabelText('Agité·e'));
    await fireEvent.press(screen.getByLabelText('Travail'));
    await fireEvent.changeText(screen.getByLabelText('Note privée (facultatif)'), '  Journée chargée  ');
    await fireEvent.press(screen.getByLabelText('Enregistrer'));

    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
    expect(moodApi.create).toHaveBeenCalledWith({
      mood: 6,
      energy: null,
      motivation: null,
      activity: null,
      stress: 4,
      anxiety: null,
      irritability: null,
      agitation: null,
      impulsivity: null,
      factors: ['Travail'],
      note: 'Journée chargée',
      emotions: [{ name: 'Agité·e' }],
    });
    expect(await screen.findByText('Merci, c’est noté.')).toBeTruthy();
  });

  it('keeps the user on the screen and explains when saving fails', async () => {
    (moodApi.create as jest.Mock).mockRejectedValue(new ApiError(0, 'Connexion impossible. Vérifie ta connexion internet.'));
    await renderScreen(<MoodCheckIn />);
    await fireEvent(screen.getByLabelText('Humeur'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    await fireEvent.press(screen.getByLabelText('Enregistrer'));
    expect(await screen.findByText('Connexion impossible. Vérifie ta connexion internet.')).toBeTruthy();
    expect(mockRouter.back).not.toHaveBeenCalled();
  });
});

describe('Email verification journey', () => {
  it('confirms a 6-digit code', async () => {
    (meApi.get as jest.Mock).mockResolvedValue({ id: 'u', email: 'alex@example.com', display_name: 'Alex', is_admin: false, email_verified: false, created_at: '' });
    (authApi.confirmEmail as jest.Mock).mockResolvedValue({ detail: 'Adresse email vérifiée. Merci !' });
    await renderScreen(<VerifyEmail />);
    const field = screen.getByLabelText('Code de vérification');
    await fireEvent.changeText(field, '12a34 56');
    expect(screen.getByLabelText('Code de vérification').props.value).toBe('123456');
    await fireEvent.press(screen.getByLabelText('Vérifier'));
    await waitFor(() => expect(authApi.confirmEmail).toHaveBeenCalledWith('123456'));
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
  });
});
