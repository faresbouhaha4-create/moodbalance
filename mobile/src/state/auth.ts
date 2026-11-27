import * as Device from 'expo-device';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { create } from 'zustand';

import { setTokenProvider } from '@/api/client';
import { authApi } from '@/api/endpoints';
import type { Consent, TokenPair } from '@/api/types';
import { queryClient } from '@/state/queryClient';

const ACCESS_KEY = 'mb.access';
const REFRESH_KEY = 'mb.refresh';

type Status = 'loading' | 'signedOut' | 'signedIn';

interface AuthState {
  status: Status;
  access: string | null;
  refresh: string | null;
  reduceMotion: boolean;
  bootstrap(): Promise<void>;
  login(email: string, password: string): Promise<void>;
  register(input: { email: string; password: string; displayName: string; timezone: string; consents: Consent[] }): Promise<void>;
  logout(): Promise<void>;
  clearLocal(): Promise<void>;
  setReduceMotion(v: boolean): void;
}

// Web (dev preview only) has no secure enclave: fall back to memory.
const memory = new Map<string, string>();
const storage = {
  get: (k: string) => (Platform.OS === 'web' ? Promise.resolve(memory.get(k) ?? null) : SecureStore.getItemAsync(k)),
  set: (k: string, v: string) =>
    Platform.OS === 'web'
      ? Promise.resolve(void memory.set(k, v))
      : SecureStore.setItemAsync(k, v, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY }),
  del: (k: string) => (Platform.OS === 'web' ? Promise.resolve(void memory.delete(k)) : SecureStore.deleteItemAsync(k)),
};

const deviceName = () => Device.modelName ?? Platform.OS;

export const useAuth = create<AuthState>((set, get) => {
  const persist = async (t: TokenPair) => {
    await storage.set(ACCESS_KEY, t.access_token);
    await storage.set(REFRESH_KEY, t.refresh_token);
    set({ access: t.access_token, refresh: t.refresh_token, status: 'signedIn' });
  };

  setTokenProvider({
    getAccess: () => get().access,
    getRefresh: () => get().refresh,
    onRefreshed: persist,
    onSignedOut: () => get().clearLocal(),
  });

  return {
    status: 'loading',
    access: null,
    refresh: null,
    reduceMotion: false,
    async bootstrap() {
      const [access, refresh] = await Promise.all([storage.get(ACCESS_KEY), storage.get(REFRESH_KEY)]);
      set({ access, refresh, status: refresh ? 'signedIn' : 'signedOut' });
    },
    async login(email, password) {
      await persist(await authApi.login(email.trim(), password, deviceName()));
    },
    async register({ email, password, displayName, timezone, consents }) {
      const tokens = await authApi.register({
        email: email.trim(),
        password,
        display_name: displayName.trim(),
        timezone,
        locale: 'fr',
        consents,
        device_name: deviceName(),
      });
      await persist(tokens);
    },
    async logout() {
      try {
        await authApi.logout();
      } catch {
        /* already invalid server-side: still clear locally */
      }
      await get().clearLocal();
    },
    async clearLocal() {
      await Promise.all([storage.del(ACCESS_KEY), storage.del(REFRESH_KEY)]);
      queryClient.clear(); // never keep another account's private data in memory
      set({ access: null, refresh: null, status: 'signedOut' });
    },
    setReduceMotion(v) {
      set({ reduceMotion: v });
    },
  };
});
