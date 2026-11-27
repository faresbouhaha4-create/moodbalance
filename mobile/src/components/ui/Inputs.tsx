import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Switch, TextInput, View, type TextInputProps } from 'react-native';

import { colors, fonts, HIT, radii, spacing } from '@/theme/tokens';

import { Text } from './Text';

const tap = () => {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => undefined);
};

interface FieldProps extends TextInputProps {
  label: string;
  error?: string;
  hint?: string;
  secure?: boolean;
}

export function TextField({ label, error, hint, secure, multiline, style, ...rest }: FieldProps) {
  const [hidden, setHidden] = useState(!!secure);
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: spacing.xs }}>
      <Text variant="small" muted>
        {label}
      </Text>
      <View style={[styles.field, multiline && { minHeight: 140, alignItems: 'flex-start' }, focused && { borderColor: colors.focus }, !!error && { borderColor: colors.danger }]}>
        <TextInput
          accessibilityLabel={label}
          accessibilityHint={hint}
          placeholderTextColor={colors.textMuted}
          secureTextEntry={hidden}
          multiline={multiline}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[styles.input, multiline && { textAlignVertical: 'top', paddingTop: spacing.md }, style]}
          {...rest}
        />
        {secure && (
          <Pressable accessibilityRole="button" accessibilityLabel={hidden ? 'Afficher le mot de passe' : 'Masquer le mot de passe'} onPress={() => setHidden((h) => !h)} style={styles.eye}>
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={colors.textMuted} />
          </Pressable>
        )}
      </View>
      {error ? (
        <Text variant="small" color={colors.danger} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="small" muted>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

/** 0–10 (or custom range) scale. Fully operable with screen readers via adjustable actions. */
export function LevelPicker({
  label,
  value,
  onChange,
  min = 0,
  max = 10,
  color = colors.primary,
  lowLabel,
  highLabel,
  valueLabel,
  optional,
}: {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  min?: number;
  max?: number;
  color?: string;
  lowLabel?: string;
  highLabel?: string;
  valueLabel?: (v: number) => string | undefined;
  optional?: boolean;
}) {
  const steps = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  const described = value === null ? 'non renseigné' : `${value} sur ${max}${valueLabel?.(value) ? `, ${valueLabel(value)}` : ''}`;
  return (
    <View
      style={{ gap: spacing.sm }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: described }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        const cur = value ?? Math.round((min + max) / 2);
        if (e.nativeEvent.actionName === 'increment') onChange(Math.min(max, cur + 1));
        if (e.nativeEvent.actionName === 'decrement') onChange(Math.max(min, cur - 1));
      }}
    >
      <View style={styles.levelHead}>
        <Text variant="bodyStrong">{label}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <Text variant="small" color={value === null ? colors.textMuted : color}>
            {value === null ? (optional ? 'Facultatif' : '—') : `${value}${valueLabel?.(value) ? ` · ${valueLabel(value)}` : ''}`}
          </Text>
          {optional && value !== null && (
            <Pressable accessibilityLabel={`Effacer ${label}`} onPress={() => onChange(null)} hitSlop={10}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          )}
        </View>
      </View>
      <View style={styles.levelRow} importantForAccessibility="no-hide-descendants">
        {steps.map((n) => {
          const active = value !== null && n <= value;
          const selected = n === value;
          return (
            <Pressable
              key={n}
              onPress={() => {
                tap();
                onChange(n);
              }}
              hitSlop={{ top: 12, bottom: 12 }}
              style={[styles.levelDot, { backgroundColor: active ? color : colors.surfaceMuted, opacity: active ? 0.35 + 0.65 * ((n - min + 1) / steps.length) : 1 }, selected && styles.levelSelected]}
            />
          );
        })}
      </View>
      {(lowLabel || highLabel) && (
        <View style={styles.levelHead}>
          <Text variant="caption" muted>
            {lowLabel}
          </Text>
          <Text variant="caption" muted>
            {highLabel}
          </Text>
        </View>
      )}
    </View>
  );
}

export function Chip({ label, selected, onPress, icon }: { label: string; selected?: boolean; onPress?: () => void; icon?: keyof typeof Ionicons.glyphMap }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: !!selected }}
      accessibilityLabel={label}
      onPress={() => {
        tap();
        onPress?.();
      }}
      style={[styles.chip, selected && { backgroundColor: colors.primary, borderColor: colors.primary }]}
    >
      {icon && <Ionicons name={icon} size={14} color={selected ? colors.textInverse : colors.textMuted} />}
      <Text variant="small" color={selected ? colors.textInverse : colors.text}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Multi-select chips with an optional "add your own" input. */
export function ChipSelector({ options, selected, onChange, allowCustom, customPlaceholder = 'Ajouter…' }: { options: string[]; selected: string[]; onChange: (v: string[]) => void; allowCustom?: boolean; customPlaceholder?: string }) {
  const [draft, setDraft] = useState('');
  const all = Array.from(new Set([...options, ...selected]));
  const toggle = (o: string) => onChange(selected.includes(o) ? selected.filter((s) => s !== o) : [...selected, o]);
  const add = () => {
    const v = draft.trim();
    if (v && !selected.includes(v)) onChange([...selected, v]);
    setDraft('');
  };
  return (
    <View style={{ gap: spacing.sm }}>
      <View style={styles.chipWrap}>
        {all.map((o) => (
          <Chip key={o} label={o} selected={selected.includes(o)} onPress={() => toggle(o)} />
        ))}
      </View>
      {allowCustom && (
        <View style={[styles.field, { paddingRight: spacing.xs }]}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder={customPlaceholder}
            placeholderTextColor={colors.textMuted}
            onSubmitEditing={add}
            returnKeyType="done"
            maxLength={48}
            accessibilityLabel={customPlaceholder}
            style={styles.input}
          />
          <Pressable accessibilityRole="button" accessibilityLabel="Ajouter" onPress={add} style={styles.eye}>
            <Ionicons name="add-circle" size={26} color={colors.primary} />
          </Pressable>
        </View>
      )}
    </View>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={styles.segment} accessibilityRole="tablist">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => {
              tap();
              onChange(o.value);
            }}
            style={[styles.segmentItem, active && styles.segmentActive]}
          >
            <Text variant="small" color={active ? colors.text : colors.textMuted}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ToggleRow({ label, description, value, onChange }: { label: string; description?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.toggle}>
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{label}</Text>
        {description && (
          <Text variant="small" muted>
            {description}
          </Text>
        )}
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.primary, false: colors.border }}
        thumbColor={colors.surface}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: HIT + 4,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
  },
  input: { flex: 1, fontFamily: fonts.regular, fontSize: 16, color: colors.text, paddingVertical: spacing.sm },
  eye: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  levelHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  levelRow: { flexDirection: 'row', gap: 4 },
  levelDot: { flex: 1, height: 28, borderRadius: 8 },
  levelSelected: { transform: [{ scaleY: 1.25 }], borderWidth: 2, borderColor: colors.surface },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  segment: { flexDirection: 'row', backgroundColor: colors.surfaceMuted, borderRadius: radii.pill, padding: 4 },
  segmentItem: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill },
  segmentActive: { backgroundColor: colors.surface, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, elevation: 1 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: HIT + 8 },
});
