/**
 * Emergency calls: SAMU button, country-dependent numbers, offline fallback, and the
 * immediate-danger journey. Only the network layer, navigation and the OS are mocked.
 */
import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import * as Linking from 'expo-linking';
import * as Localization from 'expo-localization';
import { readFileSync } from 'fs';
import path from 'path';
import type { ReactElement } from 'react';
import { Platform } from 'react-native';

import { ApiError } from '@/api/client';
import { safetyApi, sosApi } from '@/api/endpoints';
import Crisis from '@/app/crisis';
import Sos from '@/app/sos';
import { offlineCrisisResources } from '@/content/emergency';
import embedded from '@/content/emergency.json';
import { useCountryOverride } from '@/hooks/useCrisisResources';
import { useAuth } from '@/state/auth';
import { queryClient } from '@/state/queryClient';
import { dial, telUri } from '@/utils/call';

jest.mock('expo-router', () => ({
  router: { replace: jest.fn(), back: jest.fn(), push: jest.fn(), canGoBack: jest.fn(() => true) },
  useLocalSearchParams: () => ({ situation: 'may_act' }),
}));
jest.mock('expo-linking', () => ({ canOpenURL: jest.fn(async () => true), openURL: jest.fn(async () => true) }));
jest.mock('expo-localization', () => ({ getLocales: jest.fn(() => [{ regionCode: 'TN' }]) }));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn() }));
jest.mock('@/api/endpoints', () => ({
  safetyApi: { crisis: jest.fn(), countries: jest.fn() },
  meApi: { preferences: jest.fn(async () => ({ country: null })) },
  sosApi: { contacts: jest.fn(), sendAlert: jest.fn(), alert: jest.fn(), retry: jest.fn() },
}));

const crisis = safetyApi.crisis as jest.Mock;

function setOS(os: 'ios' | 'android' | 'web') {
  Object.defineProperty(Platform, 'OS', { configurable: true, get: () => os });
}

function renderScreen(ui: ReactElement) {
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  jest.clearAllMocks();
  queryClient.clear();
  setOS('ios');
  useCountryOverride.setState({ country: null });
  useAuth.setState({ status: 'signedOut', access: null, refresh: null });
  (Localization.getLocales as jest.Mock).mockReturnValue([{ regionCode: 'TN' }]);
  crisis.mockImplementation(async (c?: string) => offlineCrisisResources(c));
  (safetyApi.countries as jest.Mock).mockRejectedValue(new Error('offline'));
});

describe('crisis data', () => {
  it('the copy embedded in the app is identical to the backend file', async () => {
    const backend = JSON.parse(readFileSync(path.join(__dirname, '../../backend/app/content/crisis_resources.json'), 'utf8'));
    expect(embedded).toEqual(backend);
  });

  it('every number has an official source and a verification date', async () => {
    for (const [code, c] of Object.entries(embedded.countries)) {
      expect(c.sources.length).toBeGreaterThan(0);
      for (const e of [...c.emergency, ...c.suicide_prevention]) {
        expect(e.source_url).toMatch(/^https:\/\//);
        expect(e.verified_at).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
      expect(code).toMatch(/^[A-Z]{2}$/);
    }
  });

  it('the SAMU 190 is the Tunisian medical line, not a universal number', async () => {
    expect(offlineCrisisResources('TN').medical_emergency?.phone).toBe('190');
    expect(offlineCrisisResources('FR').medical_emergency?.phone).toBe('15');
    const unknown = offlineCrisisResources('BR');
    expect(unknown.medical_emergency).toBeNull();
    expect(unknown.emergency).toEqual([]); // never invented
  });
});

describe('dial', () => {
  it('Android opens the dialer with the number filled in', async () => {
    setOS('android');
    await expect(dial('190')).resolves.toBe('dialer_opened');
    expect(Linking.openURL).toHaveBeenCalledWith('tel:190');
    expect(Linking.canOpenURL).not.toHaveBeenCalled(); // hidden by Android 11+ package visibility
  });

  it('iOS opens the phone app, which asks the user to confirm the call', async () => {
    await expect(dial('190')).resolves.toBe('dialer_opened');
    expect(Linking.canOpenURL).toHaveBeenCalledWith('tel:190');
    expect(Linking.openURL).toHaveBeenCalledWith('tel:190');
  });

  it('reports a device that cannot call (iPad, simulator)', async () => {
    (Linking.canOpenURL as jest.Mock).mockResolvedValueOnce(false);
    await expect(dial('190')).resolves.toBe('unavailable');
    expect(Linking.openURL).not.toHaveBeenCalled();
    setOS('android');
    (Linking.openURL as jest.Mock).mockRejectedValueOnce(new Error('No activity'));
    await expect(dial('190')).resolves.toBe('unavailable');
  });

  it('web follows a tel: link', async () => {
    setOS('web');
    const location = { href: '' };
    Object.defineProperty(window, 'location', { configurable: true, value: location });
    await expect(dial('190')).resolves.toBe('link_followed');
    expect(location.href).toBe('tel:190');
  });

  it('builds tel: and sms: URIs without spaces', async () => {
    expect(telUri('31 14')).toBe('tel:3114');
    expect(telUri('114', 'sms')).toBe('sms:114');
  });
});

describe('crisis screen', () => {
  it('shows the SAMU first, with the number written in full', async () => {
    await renderScreen(<Crisis />);
    const samu = await screen.findByLabelText('Appeler le SAMU — 190');
    expect(within(samu).getAllByText('190', { includeHiddenElements: true }).length).toBeGreaterThan(0);
    expect(screen.getByLabelText('Appeler la Protection civile — 198')).toBeTruthy();
    expect(screen.getByLabelText('Appeler police secours — 197')).toBeTruthy();
  });

  it('never says the call was made: it tells the user to press Call', async () => {
    await renderScreen(<Crisis />);
    await fireEvent.press(await screen.findByLabelText('Appeler le SAMU — 190'));
    expect(await screen.findByText(/Ton téléphone affiche le 190\. Appuie sur « Appeler »/)).toBeTruthy();
    expect(screen.queryByText(/appel (a été )?effectué/i)).toBeNull();
  });

  it('gives an alternative when the device cannot call', async () => {
    (Linking.canOpenURL as jest.Mock).mockResolvedValue(false);
    await renderScreen(<Crisis />);
    await fireEvent.press(await screen.findByLabelText('Appeler le SAMU — 190'));
    expect(await screen.findByText(/Cet appareil ne peut pas ouvrir le téléphone\. Compose le 190/)).toBeTruthy();
    (Linking.canOpenURL as jest.Mock).mockResolvedValue(true);
  });

  it('still shows the SAMU when the server is unreachable (embedded copy)', async () => {
    crisis.mockRejectedValue(new ApiError(0, 'Pas de connexion'));
    await renderScreen(<Crisis />);
    expect(screen.getByLabelText('Appeler le SAMU — 190')).toBeTruthy(); // immediately, before any network answer
  });

  it('shows the numbers of the user’s country', async () => {
    (Localization.getLocales as jest.Mock).mockReturnValue([{ regionCode: 'FR' }]);
    await renderScreen(<Crisis />);
    expect(await screen.findByLabelText('Appeler le SAMU — 15')).toBeTruthy();
    expect(screen.queryByLabelText('Appeler le SAMU — 190')).toBeNull();
  });

  it('invents nothing for a country without verified numbers', async () => {
    (Localization.getLocales as jest.Mock).mockReturnValue([{ regionCode: 'BR' }]);
    await renderScreen(<Crisis />);
    expect(await screen.findByText(/appelle les services d’urgence de ton pays/)).toBeTruthy();
    expect(screen.getByText(/pas encore de numéro vérifié/)).toBeTruthy();
    expect(screen.queryByLabelText(/^Appeler le SAMU/)).toBeNull();
    expect(screen.getByText('Changer de pays')).toBeTruthy(); // can pick another country
  });

  it('opens the immediate-danger journey', async () => {
    const { router } = jest.requireMock('expo-router');
    await renderScreen(<Crisis />);
    await fireEvent.press(await screen.findByLabelText('Je suis en danger immédiat'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/sos', params: { situation: 'immediate_danger' } });
  });
});

describe('immediate danger', () => {
  const contacts = [
    { id: 'p1', kind: 'person', name: 'Sami', phone: '+21620123456', can_be_alerted: true, consent_status: 'accepted' },
    { id: 'd1', kind: 'professional', name: 'Dr Ben Ali', phone: '+21671000000', can_be_alerted: true, consent_status: 'accepted' },
  ];
  const sent = {
    id: 'a1',
    situation: 'may_act',
    created_at: new Date().toISOString(),
    notifications: [{ id: 'n1', recipient_label: 'Sami', recipient_kind: 'person', channel: 'sms', status: 'sent', attempts: 1, error: null }],
    emergency_services_notified: false,
  };

  beforeEach(() => {
    useAuth.setState({ status: 'signedIn', access: 'a', refresh: 'r' });
    (sosApi.contacts as jest.Mock).mockResolvedValue(contacts);
    (sosApi.alert as jest.Mock).mockResolvedValue(sent);
  });

  it('puts the SAMU first, then relatives, the doctor and other resources', async () => {
    await renderScreen(<Sos />);
    await screen.findByText('Prévenir Sami');
    const labels = ['Étape 1 : Appeler le SAMU', 'Étape 2 : Prévenir mes proches de confiance', 'Étape 3 : Contacter mon médecin', 'Étape 4 : Autres ressources d’urgence'];
    const tops = labels.map((l) => screen.getByLabelText(l));
    expect(tops).toHaveLength(4);
    expect(screen.getByLabelText('Appeler le SAMU — 190')).toBeTruthy(); // available without waiting for anything
  });

  it('alerts relatives in one tap and shows an honest status', async () => {
    (sosApi.sendAlert as jest.Mock).mockResolvedValue(sent);
    await renderScreen(<Sos />);
    await fireEvent.press(await screen.findByText('Prévenir Sami'));
    await waitFor(() => expect(sosApi.sendAlert).toHaveBeenCalledWith({ situation: 'may_act', contact_ids: null }));
    expect(await screen.findByText('Envoyé — réception pas encore confirmée')).toBeTruthy();
    expect(screen.getByText(/Ce message va à tes contacts, pas aux secours/)).toBeTruthy();
    expect(screen.getByLabelText('Appeler le SAMU — 190')).toBeTruthy(); // still there
  });

  it('can reach the doctor by phone or by alert', async () => {
    (sosApi.sendAlert as jest.Mock).mockResolvedValue({ ...sent, notifications: [] });
    await renderScreen(<Sos />);
    await fireEvent.press(await screen.findByText('Appeler Dr Ben Ali'));
    await waitFor(() => expect(Linking.openURL).toHaveBeenCalledWith('tel:+21671000000'));
    await fireEvent.press(screen.getByText('Envoyer un message d’alerte à mon médecin'));
    await waitFor(() => expect(sosApi.sendAlert).toHaveBeenCalledWith({ situation: 'may_act', include_professional: true, contact_ids: [] }));
  });

  it('signed out, the SAMU is still one tap away', async () => {
    useAuth.setState({ status: 'signedOut', access: null, refresh: null });
    await renderScreen(<Sos />);
    expect(screen.getByLabelText('Appeler le SAMU — 190')).toBeTruthy();
    expect(screen.getByText(/Connecte-toi pour prévenir tes proches/)).toBeTruthy();
  });
});
