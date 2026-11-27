import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { colors, HIT, radii, spacing } from '@/theme/tokens';

import { Text } from './Text';

type Variant = 'primary' | 'secondary' | 'quiet' | 'danger';

interface Props {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  loading?: boolean;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: ViewStyle;
  accessibilityHint?: string;
  compact?: boolean;
}

/**
 * primary  — the one thing to do now (indigo fill). One per screen region.
 * secondary — an alternative action (hairline outline, indigo text).
 * quiet    — a text action.
 * danger   — destructive, always isolated from other actions.
 */
export function Button({ label, onPress, variant = 'primary', loading, disabled, icon, style, accessibilityHint, compact }: Props) {
  const inactive = disabled || loading;
  const disabledPrimary = variant === 'primary' && !!disabled && !loading;
  const fg = disabledPrimary ? colors.textMuted : variant === 'primary' ? colors.onAction : variant === 'danger' ? colors.danger : colors.action;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      onPress={() => {
        if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => undefined);
        onPress?.();
      }}
      android_ripple={{ color: variant === 'primary' ? 'rgba(255,255,255,0.18)' : colors.actionSoft }}
      style={({ pressed }) => [
        styles.base,
        compact && styles.compact,
        variant === 'primary' && { backgroundColor: pressed ? colors.actionPressed : colors.action },
        variant === 'secondary' && { borderWidth: 1, borderColor: colors.hairlineStrong, backgroundColor: pressed ? colors.actionSoft : 'transparent' },
        variant === 'danger' && { borderWidth: 1, borderColor: colors.danger, backgroundColor: pressed ? colors.dangerSoft : 'transparent' },
        variant === 'quiet' && { paddingHorizontal: spacing.sm, backgroundColor: pressed ? colors.actionSoft : 'transparent' },
        disabledPrimary && { backgroundColor: colors.sunk, borderWidth: 1, borderColor: colors.hairlineStrong },
        inactive && !disabledPrimary && { opacity: 0.45 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.row}>
          {icon && <Ionicons name={icon} size={19} color={fg} />}
          <Text variant="bodyStrong" color={fg} numberOfLines={2} center>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: HIT + 8,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  compact: { minHeight: HIT - 4, paddingHorizontal: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
