import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { ApiError } from '@/api/client';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { colors, motion, radii, spacing } from '@/theme/tokens';

import { Button } from './Button';
import { Text } from './Text';

export function Skeleton({ height = 16, width = '100%', style }: { height?: number; width?: ViewStyle['width']; style?: ViewStyle }) {
  const reduced = useReducedMotion();
  const v = useRef(new Animated.Value(0.55)).current;
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 800, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0.55, duration: 800, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, reduced]);
  return <Animated.View style={[{ height, width, borderRadius: radii.sm, backgroundColor: colors.sunk, opacity: v }, style]} />;
}

/** Placeholder shaped like the screen it stands for: a title line, a figure, rows. */
export function LoadingState({ lines = 3 }: { lines?: number }) {
  return (
    <View style={{ gap: spacing.lg, paddingTop: spacing.sm }} accessibilityLabel="Chargement" accessibilityRole="progressbar">
      <Skeleton height={120} style={{ borderRadius: radii.lg }} />
      {Array.from({ length: lines }, (_, i) => (
        <View key={i} style={{ gap: spacing.sm }}>
          <Skeleton height={14} width="40%" />
          <Skeleton height={14} width={i % 2 ? '70%' : '85%'} />
        </View>
      ))}
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const message = error instanceof ApiError ? error.message : 'Impossible de charger ces informations pour le moment.';
  return (
    <View style={styles.center} accessibilityLiveRegion="polite">
      <Ionicons name="cloud-offline-outline" size={28} color={colors.textMuted} />
      <Text center muted>
        {message}
      </Text>
      {onRetry && <Button label="Réessayer" variant="secondary" compact onPress={onRetry} />}
    </View>
  );
}

export function EmptyState({ icon, title, text, action }: { icon: keyof typeof Ionicons.glyphMap; title: string; text?: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View style={styles.center}>
      <Ionicons name={icon} size={28} color={colors.textMuted} />
      <Text variant="heading" center>
        {title}
      </Text>
      {text && (
        <Text center muted style={{ maxWidth: 320 }}>
          {text}
        </Text>
      )}
      {action && <Button label={action.label} variant="secondary" compact onPress={action.onPress} style={{ marginTop: spacing.xs }} />}
    </View>
  );
}

// ---------- Toast (brief confirmation after an action, never for errors that need a decision) ----------

interface ToastState {
  message: string | null;
  tone: 'success' | 'error';
  show(message: string, tone?: 'success' | 'error'): void;
  hide(): void;
}

export const useToast = create<ToastState>((set) => ({
  message: null,
  tone: 'success',
  show: (message, tone = 'success') => set({ message, tone }),
  hide: () => set({ message: null }),
}));

export const toast = {
  success: (m: string) => useToast.getState().show(m, 'success'),
  error: (e: unknown) => useToast.getState().show(e instanceof ApiError ? e.message : String((e as Error)?.message ?? e), 'error'),
};

export function ToastHost() {
  const { message, tone, hide } = useToast();
  const reduced = useReducedMotion();
  const insets = useSafeAreaInsets();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!message) return;
    Animated.timing(v, { toValue: 1, duration: reduced ? 0 : motion.base, easing: Easing.out(Easing.exp), useNativeDriver: true }).start();
    const t = setTimeout(() => {
      Animated.timing(v, { toValue: 0, duration: reduced ? 0 : motion.fast, useNativeDriver: true }).start(() => hide());
    }, 3200);
    return () => clearTimeout(t);
  }, [message, v, hide, reduced]);
  if (!message) return null;
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      style={[styles.toast, { bottom: 76 + insets.bottom, opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }]}
    >
      <Ionicons name={tone === 'success' ? 'checkmark-circle' : 'alert-circle'} size={20} color={tone === 'success' ? '#E9D3AC' : '#F2C9BE'} />
      <Text variant="small" color={colors.raised} style={{ flex: 1 }}>
        {message}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xxl, paddingHorizontal: spacing.lg },
  toast: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.text,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
});
