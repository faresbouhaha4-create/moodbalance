import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useRef, type ReactNode } from 'react';
import {
  Animated,
  Easing,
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
import { colors, HIT, motion, radii, spacing } from '@/theme/tokens';

import { Text } from './Text';

interface ScreenProps {
  children: ReactNode;
  /** Large title (top-level screens) or inline title (detail screens, with back). */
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
    title || back || right ? (
      <View style={styles.header}>
        {(back || right) && (
          <View style={styles.headerBar}>
            {back ? (
              <IconButton icon="chevron-back" label="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
            ) : (
              <View />
            )}
            {right}
          </View>
        )}
        {title && <Text variant={back ? 'title' : 'display'}>{title}</Text>}
        {subtitle && <Text muted>{subtitle}</Text>}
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
            refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.action} colors={[colors.action]} /> : undefined}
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
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={6} style={({ pressed }) => [styles.iconBtn, pressed && { backgroundColor: colors.sunk }]}>
      <Ionicons name={icon} size={24} color={color} />
    </Pressable>
  );
}

/** A pill-shaped header action (e.g. « Aide »). */
export function PillLink({ label, icon, onPress }: { label: string; icon?: keyof typeof Ionicons.glyphMap; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.pill, pressed && { backgroundColor: colors.sunk }]}>
      {icon && <Ionicons name={icon} size={16} color={colors.action} />}
      <Text variant="smallStrong" color={colors.action}>
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * A flat plane (no shadow). Use sparingly: most content sits directly on the ground,
 * grouped by Section and separated by hairlines.
 */
export function Card({ children, style, onPress, accessibilityLabel, tone = 'default' }: { children: ReactNode; style?: ViewStyle; onPress?: () => void; accessibilityLabel?: string; tone?: 'default' | 'hero' | 'soft' }) {
  const bg = tone === 'hero' ? colors.action : tone === 'soft' ? colors.sunk : colors.raised;
  const content = <View style={[styles.card, { backgroundColor: bg }, tone === 'default' && styles.cardLine, style]}>{children}</View>;
  if (!onPress) return content;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
      {content}
    </Pressable>
  );
}

export function Section({ title, action, children, first }: { title: string; action?: { label: string; onPress: () => void }; children: ReactNode; first?: boolean }) {
  return (
    <View style={[styles.section, first && { marginTop: spacing.lg }]}>
      <View style={styles.sectionHead}>
        <Text variant="heading" accessibilityRole="header">
          {title}
        </Text>
        {action && (
          <Pressable accessibilityRole="button" accessibilityLabel={action.label} onPress={action.onPress} hitSlop={12} style={styles.sectionAction}>
            <Text variant="small" color={colors.action}>
              {action.label}
            </Text>
          </Pressable>
        )}
      </View>
      {children}
    </View>
  );
}

/** List row separated by hairlines. Value on the right, or a chevron when it navigates. */
export function Row({
  icon,
  title,
  subtitle,
  value,
  figure,
  figureColor,
  onPress,
  right,
  danger,
  last,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  value?: string;
  figure?: string;
  figureColor?: string;
  onPress?: () => void;
  right?: ReactNode;
  danger?: boolean;
  last?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={[title, figure, subtitle, value].filter(Boolean).join('. ')}
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.row, !last && styles.rowLine, pressed && { backgroundColor: colors.sunk }]}
    >
      {icon && <Ionicons name={icon} size={21} color={danger ? colors.danger : colors.textMuted} style={{ width: 26 }} />}
      <View style={{ flex: 1, gap: 2 }}>
        <Text color={danger ? colors.danger : undefined}>{title}</Text>
        {subtitle && (
          <Text variant="small" muted>
            {subtitle}
          </Text>
        )}
      </View>
      {figure && (
        <Text variant="figureXs" color={figureColor ?? colors.text} tabular>
          {figure}
        </Text>
      )}
      {value && (
        <Text variant="small" muted tabular style={{ maxWidth: '45%', textAlign: 'right' }}>
          {value}
        </Text>
      )}
      {right ?? (onPress && <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />)}
    </Pressable>
  );
}

/** Group of rows between two hairlines. */
export function Group({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.group, style]}>{children}</View>;
}

/** Calm informative note (no colour alarm). */
export function Note({ children, icon = 'information-circle-outline' }: { children: ReactNode; icon?: keyof typeof Ionicons.glyphMap }) {
  return (
    <View style={styles.note}>
      <Ionicons name={icon} size={18} color={colors.textMuted} style={{ marginTop: 2 }} />
      <View style={{ flex: 1 }}>{typeof children === 'string' ? <Text variant="small" muted>{children}</Text> : children}</View>
    </View>
  );
}

/** Content settles in once (fade + 6px rise, ease-out). Visible immediately with reduced motion. */
export function FadeIn({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: ViewStyle }) {
  const reduced = useReducedMotion();
  const v = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) {
      v.setValue(1);
      return;
    }
    Animated.timing(v, { toValue: 1, duration: motion.slow, delay, easing: Easing.out(Easing.exp), useNativeDriver: true }).start();
  }, [v, delay, reduced]);
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  // Readable column on tablets and desktop web; phones use the full width
  content: { paddingHorizontal: spacing.xl, paddingTop: spacing.sm, gap: spacing.md, width: '100%', maxWidth: 720, alignSelf: 'center' },
  header: { gap: spacing.xs, marginBottom: spacing.sm },
  headerBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginLeft: -spacing.md, minHeight: HIT },
  footer: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: spacing.xl, paddingTop: spacing.md, paddingBottom: spacing.lg, backgroundColor: colors.background, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.hairline },
  iconBtn: { width: HIT, height: HIT, borderRadius: HIT / 2, alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: spacing.md, borderRadius: radii.pill, borderWidth: 1, borderColor: colors.hairlineStrong },
  card: { borderRadius: radii.lg, padding: spacing.lg, gap: spacing.sm },
  cardLine: { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.hairline },
  section: { gap: spacing.md, marginTop: spacing.xxl },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 32 },
  sectionAction: { minHeight: 32, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: HIT + 8, paddingVertical: spacing.sm },
  rowLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.hairline },
  group: { borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.hairline },
  note: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md, borderRadius: radii.md, backgroundColor: colors.sunk },
});
