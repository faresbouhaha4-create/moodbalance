import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View, type ViewStyle } from 'react-native';
import { create } from 'zustand';

import { ApiError } from '@/api/client';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { colors, radii, spacing } from '@/theme/tokens';

import { Button } from './Button';
import { Text } from './Text';

export function Skeleton({ height = 16, width = '100%', style }: { height?: number; width?: ViewStyle['width']; style?: ViewStyle }) {
  const reduced = useReducedMotion();
  const v = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0.5, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, reduced]);
  return <Animated.View style={[{ height, width, borderRadius: radii.sm, backgroundColor: colors.border, opacity: v }, style]} />;
}

export function LoadingState({ lines = 3 }: { lines?: number }) {
  return (
    <View style={{ gap: spacing.md }} accessibilityLabel="Chargement" accessibilityRole="progressbar">
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} height={i === 0 ? 120 : 72} style={{ borderRadius: radii.lg }} />
      ))}
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const message = error instanceof ApiError ? error.message : 'Impossible de charger ces informations.';
  return (
    <View style={styles.center} accessibilityLiveRegion="polite">
      <Ionicons name="cloud-offline-outline" size={32} color={colors.textMuted} />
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
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={26} color={colors.primary} />
      </View>
      <Text variant="heading" center>
        {title}
      </Text>
      {text && (
        <Text center muted>
          {text}
        </Text>
      )}
      {action && <Button label={action.label} compact onPress={action.onPress} />}
    </View>
  );
}

// ---------- Toast (non-intrusive feedback after saving) ----------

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
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!message) return;
    Animated.timing(v, { toValue: 1, duration: reduced ? 0 : 220, useNativeDriver: true }).start();
    const t = setTimeout(() => {
      Animated.timing(v, { toValue: 0, duration: reduced ? 0 : 220, useNativeDriver: true }).start(() => hide());
    }, 2600);
    return () => clearTimeout(t);
  }, [message, v, hide, reduced]);
  if (!message) return null;
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      style={[styles.toast, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }] }]}
    >
      <Ionicons name={tone === 'success' ? 'checkmark-circle' : 'alert-circle'} size={20} color={tone === 'success' ? '#9FE0C5' : '#F5B5C5'} />
      <Text variant="small" color={colors.textInverse} style={{ flex: 1 }}>
        {message}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xxl, paddingHorizontal: spacing.lg },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  toast: {
    position: 'absolute',
    left: spacing.xl,
    right: spacing.xl,
    bottom: 100,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.hero,
    borderRadius: radii.md,
    padding: spacing.lg,
  },
});
