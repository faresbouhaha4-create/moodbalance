import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

import { useAuth } from '@/state/auth';

/** True when the OS asks for reduced motion OR the user disabled animations in MoodBalance. */
export function useReducedMotion(): boolean {
  const [system, setSystem] = useState(false);
  const appPref = useAuth((s) => s.reduceMotion);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setSystem).catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setSystem);
    return () => sub.remove();
  }, []);
  return system || appPref;
}
