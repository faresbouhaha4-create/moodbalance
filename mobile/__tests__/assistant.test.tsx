/**
 * « Mon assistant »: home, conversation, safety and consent screens with the real components;
 * only the network layer, navigation and the OS are mocked.
 */
import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { Alert } from 'react-native';

import { assistantApi } from '@/api/endpoints';
import type { AssistantMessage } from '@/api/types';
import AssistantHome from '@/app/(tabs)/assistant';
import AssistantChat from '@/app/assistant/[id]';
import AssistantSettingsScreen from '@/app/assistant/settings';
import { useCountryOverride } from '@/hooks/useCrisisResources';
import { useAuth } from '@/state/auth';
import { queryClient } from '@/state/queryClient';

const mockParams: { id: string; prompt?: string } = { id: 'c1' };
jest.mock('expo-router', () => ({
  router: { replace: jest.fn(), back: jest.fn(), push: jest.fn(), canGoBack: jest.fn(() => true) },
  useLocalSearchParams: () => mockParams,
}));
jest.mock('expo-linking', () => ({ canOpenURL: jest.fn(async () => true), openURL: jest.fn(async () => true) }));
jest.mock('expo-localization', () => ({ getLocales: () => [{ regionCode: 'TN' }] }));
jest.mock('@/api/endpoints', () => ({
  assistantApi: {
    status: jest.fn(),
    settings: jest.fn(),
    saveSettings: jest.fn(),
    conversations: jest.fn(),
    create: jest.fn(),
    conversation: jest.fn(),
    remove: jest.fn(),
    send: jest.fn(),
  },
  safetyApi: { crisis: jest.fn(async (c?: string) => require('@/content/emergency').offlineCrisisResources(c)), countries: jest.fn(async () => []) },
  meApi: { preferences: jest.fn(async () => ({ country: 'TN' })) },
}));

const api = assistantApi as unknown as Record<string, jest.Mock>;
const DEMO = { mode: 'demo', provider: 'demo', disclaimer: 'Mode démonstration : les réponses sont simulées par un script.', prompt_version: 'x' };

function msg(over: Partial<AssistantMessage>): AssistantMessage {
  return { id: Math.random().toString(), role: 'assistant', content: '', provider: 'demo', model: null, safety_level: 'none', context_used: [], suggestions: [], created_at: new Date().toISOString(), ...over };
}

function renderScreen(ui: ReactElement) {
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  jest.clearAllMocks();
  queryClient.clear();
  useCountryOverride.setState({ country: null });
  useAuth.setState({ status: 'signedIn', access: 'a', refresh: 'r' });
  mockParams.prompt = undefined;
  api.status.mockResolvedValue(DEMO);
  api.conversations.mockResolvedValue([]);
  api.conversation.mockResolvedValue({ id: 'c1', title: null, created_at: '', last_message_at: null, preview: null, messages: [] });
});

describe('assistant home', () => {
  it('explains its role, declares demo mode and offers starters', async () => {
    await renderScreen(<AssistantHome />);
    expect(await screen.findByText(DEMO.disclaimer)).toBeTruthy();
    expect(screen.getByText(/ne pose pas de diagnostic/)).toBeTruthy();
    expect(screen.getByLabelText('Commencer par : Mon sommeil a beaucoup changé ces derniers jours.')).toBeTruthy();
    expect(screen.getByText(/Aucune conversation/)).toBeTruthy();
  });

  it('a starter opens a new conversation with that first message', async () => {
    api.create.mockResolvedValue({ id: 'new1', messages: [] });
    const { router } = jest.requireMock('expo-router');
    await renderScreen(<AssistantHome />);
    await fireEvent.press(await screen.findByLabelText('Commencer par : Je traverse une période difficile.'));
    await waitFor(() =>
      expect(router.push).toHaveBeenCalledWith({ pathname: '/assistant/[id]', params: { id: 'new1', prompt: 'Je traverse une période difficile.' } }),
    );
  });

  it('lists conversations and deletes one after confirmation', async () => {
    api.conversations.mockResolvedValue([{ id: 'c9', title: 'Une semaine difficile', created_at: '2026-11-20T10:00:00Z', last_message_at: '2026-11-20T10:05:00Z', preview: 'Je t’écoute.' }]);
    api.remove.mockResolvedValue(undefined);
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.find((b) => b.style === 'destructive')?.onPress?.());
    await renderScreen(<AssistantHome />);
    await fireEvent.press(await screen.findByLabelText('Supprimer « Une semaine difficile »'));
    await waitFor(() => expect(api.remove).toHaveBeenCalledWith('c9'));
    alert.mockRestore();
  });
});

describe('conversation', () => {
  it('sends a message, shows the reply and labels demo replies honestly', async () => {
    let resolve: (v: unknown) => void = () => undefined;
    api.send.mockReturnValue(new Promise((r) => (resolve = r)));
    await renderScreen(<AssistantChat />);
    await fireEvent.changeText(await screen.findByLabelText('Ton message'), 'Je me sens perdu.');
    await fireEvent.press(screen.getByLabelText('Envoyer'));
    expect(await screen.findByLabelText('Réponse simulée en préparation…')).toBeTruthy(); // typing indicator
    resolve({
      user_message: msg({ role: 'user', content: 'Je me sens perdu.', provider: null }),
      reply: msg({ content: 'Merci de partager ça.', context_used: ['sleep'], suggestions: ['observer-une-emotion'] }),
      safety: { level: 'none', resources: null },
    });
    expect(await screen.findByText('Merci de partager ça.')).toBeTruthy();
    expect(screen.getByText('Réponse simulée · mode démo')).toBeTruthy();
    expect(screen.getByText('A tenu compte de ton sommeil, avec ton accord.')).toBeTruthy();
    expect(screen.getByLabelText('Ouvrir l’exercice Accueillir une émotion')).toBeTruthy();
    expect(api.send).toHaveBeenCalledWith('c1', 'Je me sens perdu.');
  });

  it('sends the starter chosen on the home screen automatically, once', async () => {
    mockParams.prompt = 'Je traverse une période difficile.';
    api.send.mockResolvedValue({ user_message: msg({ role: 'user', content: mockParams.prompt }), reply: msg({ content: 'Je t’écoute.' }), safety: { level: 'none', resources: null } });
    await renderScreen(<AssistantChat />);
    await waitFor(() => expect(api.send).toHaveBeenCalledTimes(1));
    expect(api.send).toHaveBeenCalledWith('c1', 'Je traverse une période difficile.');
  });

  it('in a crisis, shows the SAMU first and never claims anyone was contacted', async () => {
    api.conversation.mockResolvedValue({
      id: 'c1',
      title: 'x',
      created_at: '',
      last_message_at: null,
      preview: null,
      messages: [msg({ role: 'user', content: 'je veux en finir', provider: null, safety_level: 'crisis' }), msg({ content: 'Ce que tu écris est important…', provider: 'safety', safety_level: 'crisis' })],
    });
    await renderScreen(<AssistantChat />);
    expect(await screen.findByLabelText('Appeler le SAMU — 190')).toBeTruthy();
    expect(screen.getByText('Message de sécurité MoodBalance')).toBeTruthy();
    expect(screen.getByText(/Personne n’a été prévenu automatiquement/)).toBeTruthy();
    expect(screen.getByLabelText('Prévenir mes proches et mon médecin')).toBeTruthy();
  });

  it('keeps the message and explains when no reply could be produced', async () => {
    const { ApiError } = jest.requireActual('@/api/client');
    api.send.mockRejectedValue(new ApiError(502, 'Le service de l’assistant est injoignable. Ton message est enregistré : tu peux réessayer.'));
    await renderScreen(<AssistantChat />);
    await fireEvent.changeText(await screen.findByLabelText('Ton message'), 'Allô ?');
    await fireEvent.press(screen.getByLabelText('Envoyer'));
    expect(await screen.findByText(/Ton message est enregistré/)).toBeTruthy();
  });
});

describe('consent', () => {
  it('shares nothing by default and saves each category the user turns on', async () => {
    api.settings.mockResolvedValue({ context_scopes: [], consent_updated_at: null });
    api.saveSettings.mockResolvedValue({ context_scopes: ['sleep'], consent_updated_at: '2026-11-28T10:00:00Z' });
    await renderScreen(<AssistantSettingsScreen />);
    const sleep = await screen.findByLabelText('Mon sommeil');
    expect(sleep.props.value).toBe(false);
    expect(screen.getByLabelText('Mon journal').props.value).toBe(false);
    await fireEvent(sleep, 'valueChange', true);
    await waitFor(() => expect(api.saveSettings).toHaveBeenCalledWith(['sleep']));
  });
});
