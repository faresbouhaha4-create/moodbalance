import * as Linking from 'expo-linking';
import { Platform } from 'react-native';

import type { ContactMode } from '@/api/types';

/**
 * What actually happened when the user pressed a call button. None of these means
 * "the call was made": the phone app opens with the number ready, the user presses Call.
 * - dialer_opened: Android / iOS opened the phone app (iOS also asks to confirm)
 * - link_followed: web, the browser handed tel: to the system (we cannot know more)
 * - unavailable:   this device cannot place calls (tablet, simulator, desktop without app)
 */
export type DialOutcome = 'dialer_opened' | 'link_followed' | 'unavailable';

export function telUri(phone: string, mode: ContactMode = 'call'): string {
  const digits = phone.replace(/[^\d+]/g, '');
  return `${mode === 'sms' ? 'sms' : 'tel'}:${digits}`;
}

export async function dial(phone: string, mode: ContactMode = 'call'): Promise<DialOutcome> {
  const uri = telUri(phone, mode);
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined') return 'unavailable';
    window.location.href = uri;
    return 'link_followed';
  }
  try {
    // iOS: canOpenURL is false without telephony (iPad, simulator); tel is declared in
    // LSApplicationQueriesSchemes (app.json). Android 11+ hides apps from canOpenURL, so
    // there openURL is tried directly and rejects when no phone app can take the number.
    if (Platform.OS === 'ios' && !(await Linking.canOpenURL(uri))) return 'unavailable';
    await Linking.openURL(uri);
    return 'dialer_opened';
  } catch {
    return 'unavailable';
  }
}
