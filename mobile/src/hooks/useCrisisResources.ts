import { useQuery } from '@tanstack/react-query';
import * as Localization from 'expo-localization';
import { create } from 'zustand';

import { meApi, safetyApi } from '@/api/endpoints';
import type { CrisisResources } from '@/api/types';
import { offlineCountries, offlineCrisisResources } from '@/content/emergency';
import { useAuth } from '@/state/auth';
import { qk } from '@/state/queryClient';

/** Country picked on the emergency screen itself (signed out, or before saving it in preferences). */
export const useCountryOverride = create<{ country: string | null; set: (c: string | null) => void }>((set) => ({
  country: null,
  set: (country) => set({ country }),
}));

/**
 * Which country decides the numbers shown: an explicit choice on the screen, then the
 * country saved in the user's preferences, then the phone's region. Never assumed.
 */
export function useEmergencyCountry(): { country: string | null; origin: 'chosen' | 'preferences' | 'device' | 'none' } {
  const override = useCountryOverride((s) => s.country);
  const signedIn = useAuth((s) => s.status === 'signedIn');
  const prefs = useQuery({ queryKey: qk.preferences, queryFn: meApi.preferences, enabled: signedIn, staleTime: 600_000 });
  if (override) return { country: override, origin: 'chosen' };
  if (prefs.data?.country) return { country: prefs.data.country, origin: 'preferences' };
  const region = Localization.getLocales()[0]?.regionCode;
  if (region && /^[A-Z]{2}$/.test(region)) return { country: region, origin: 'device' };
  return { country: null, origin: 'none' };
}

/**
 * Crisis resources for the user's country. When the server cannot be reached, the copy
 * embedded in the app is used, so the emergency numbers are always on screen.
 */
export function useCrisisResources(): { data: CrisisResources; country: string | null; origin: ReturnType<typeof useEmergencyCountry>['origin']; offline: boolean } {
  const { country, origin } = useEmergencyCountry();
  const q = useQuery({
    queryKey: qk.crisis(country),
    queryFn: () => safetyApi.crisis(country ?? undefined),
    staleTime: 3_600_000,
    retry: 1,
  });
  return { data: q.data ?? offlineCrisisResources(country), country, origin, offline: !q.data };
}

export function useCrisisCountries() {
  const q = useQuery({ queryKey: qk.crisisCountries, queryFn: safetyApi.countries, staleTime: 3_600_000, retry: 1 });
  return q.data ?? offlineCountries();
}
