import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useRef, type ReactNode } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useReducedMotion } from '@/hooks/useReducedMotion';
import { colors, HIT, motion, radii, shadow, spacing } from '@/theme/tokens';

import { Text } from './Text';

interface ScreenProps {
  children: ReactNode;
  title?: string;
  subtitle?: string;
  back?: boolean;
  right?: ReactNode;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  footer?: ReactNode;
  contentStyle?: ViewStyle;
}

export function Screen({ children, title, subtitle, back, right, scroll = true, refreshing, onRefresh, footer, contentStyle }: ScreenProps) {
  const header =
    title || back ? (
      <View style={styles.header}>
        {back && <IconButton icon="chevron-back" label="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />}
        <View style={{ flex: 1 }}>
          {title && <Text variant="title">{title}</Text>}
          {subtitle && <Text muted>{subtitle}</Text>}
        </View>
        {right}
      </View>
    ) : null;

  const body = (
    <View style={[styles.content, contentStyle]}>
      {header}
      {children}
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {scroll ? (
          <ScrollView
            contentContainerStyle={{ paddingBottom: spacing.xxxl }}
            keyboardShouldPersistTaps="handled"
            refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.primary} /> : undefined}
          >
            {body}
          </ScrollView>
        ) : (
          body
        )}
        {footer && <View style={styles.footer}>{footer}</View>}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function IconButton({ icon, label, onPress, color = colors.text }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; color?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8} style={styles.iconBtn}>
      <Ionicons name={icon} size={24} color={color} />
    </Pressable>
  );
}

export function Card({ children, style, onPress, accessibilityLabel, tone = 'default' }: { children: ReactNode; style?: ViewStyle; onPress?: () => void; accessibilityLabel?: string; tone?: 'default' | 'hero' | 'soft' }) {
  const bg = tone === 'hero' ? colors.hero : tone === 'soft' ? colors.primarySoft : colors.surface;
  const content = <View style={[styles.card, { backgroundColor: bg }, tone === 'default' && shadow.card, style]}>{children}</View>;
  if (!onPress) return content;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
      {content}
    </Pressable>
  );
}

export function Section({ title, action, children }: { title: string; action?: { label: string; onPress: () => void }; children: ReactNode }) {
  return (
    <View style={{ gap: spacing.md, marginTop: spacing.xl }}>
      <View style={styles.sectionHead}>
        <Text variant="heading">{title}</Text>
        {action && (
          <Pressable accessibilityRole="link" onPress={action.onPress} hitSlop={10}>
            <Text variant="small" color={colors.primary}>
              {action.label}
            </Text>
          </Pressable>
        )}
      </View>
      {children}
    </View>
  );
}

export function Row({ icon, title, subtitle, onPress, right, danger }: { icon?: keyof typeof Ionicons.glyphMap; title: string; subtitle?: string; onPress?: () => void; right?: ReactNode; danger?: boolean }) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceMuted }]}
    >
      {icon && (
        <View style={[styles.rowIcon, danger && { backgroundColor: '#FBEAEE' }]}>
          <Ionicons name={icon} size={20} color={danger ? colors.danger : colors.primary} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong" color={danger ? colors.danger : undefined}>
          {title}
        </Text>
        {subtitle && (
          <Text variant="small" muted>
            {subtitle}
          </Text>
        )}
      </View>
      {right ?? (onPress && <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />)}
    </Pressable>
  );
}

/** Gentle fade + rise on mount. Disabled with reduced motion. */
export function FadeIn({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: ViewStyle }) {
  const reduced = useReducedMotion();
  const v = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) return;
    Animated.timing(v, { toValue: 1, duration: motion.slow, delay, useNativeDriver: true }).start();
  }, [v, delay, reduced]);
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.xl, paddingTop: spacing.md, gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  footer: { padding: spacing.lg, paddingBottom: spacing.xl, backgroundColor: colors.background, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  iconBtn: { width: HIT, height: HIT, alignItems: 'center', justifyContent: 'center', marginLeft: -spacing.md },
  card: { borderRadius: radii.lg, padding: spacing.lg, gap: spacing.sm },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: HIT + 8, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, borderRadius: radii.md },
  rowIcon: { width: 40, height: 40, borderRadius: radii.sm, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
});
