import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useMemo, useRef, useState } from 'react';
import { PanResponder, Platform, Pressable, StyleSheet, Switch, TextInput, View, type TextInputProps } from 'react-native';

import { colors, fonts, HIT, radii, spacing } from '@/theme/tokens';

import { Text } from './Text';

const tick = () => {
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
      <Text variant="smallStrong">{label}</Text>
      <View
        style={[
          styles.field,
          multiline && { minHeight: 132, alignItems: 'flex-start' },
          focused && { borderColor: colors.action, borderWidth: 1.5 },
          !!error && { borderColor: colors.danger, borderWidth: 1.5 },
        ]}
      >
        <TextInput
          accessibilityLabel={label}
          accessibilityHint={hint}
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.action}
          cursorColor={colors.action}
          secureTextEntry={hidden}
          multiline={multiline}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[styles.input, multiline && { textAlignVertical: 'top', paddingTop: spacing.md }, style]}
          {...rest}
        />
        {secure && (
          <Pressable accessibilityRole="button" accessibilityLabel={hidden ? 'Afficher le mot de passe' : 'Masquer le mot de passe'} onPress={() => setHidden((h) => !h)} style={styles.adorn}>
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={colors.textMuted} />
          </Pressable>
        )}
      </View>
      {error ? (
        <View style={styles.errorRow} accessibilityLiveRegion="polite">
          <Ionicons name="alert-circle-outline" size={16} color={colors.danger} />
          <Text variant="small" color={colors.danger} style={{ flex: 1 }}>
            {error}
          </Text>
        </View>
      ) : hint ? (
        <Text variant="small" muted>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * A 0–10 (or custom range) scale, drawn as a track you tap or drag.
 * Screen readers get an adjustable control with increment/decrement actions.
 * An empty value is shown by a dotted track (state by shape, not only colour).
 */
export function LevelPicker({
  label,
  value,
  onChange,
  min = 0,
  max = 10,
  color = colors.action,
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
  const width = useRef(1);
  const last = useRef<number | null>(value);
  last.current = value;

  const setFromX = (x: number) => {
    const ratio = Math.max(0, Math.min(1, x / width.current));
    const v = Math.round(min + ratio * (max - min));
    if (v !== last.current) {
      tick();
      last.current = v;
      onChange(v);
    }
  };
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderGrant: (e) => setFromX(e.nativeEvent.locationX),
        onPanResponderMove: (e) => setFromX(e.nativeEvent.locationX),
        onPanResponderTerminationRequest: () => false,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [min, max, onChange],
  );

  const words = value === null ? undefined : valueLabel?.(value);
  const described = value === null ? 'non renseigné' : `${value} sur ${max}${words ? `, ${words}` : ''}`;
  const ratio = value === null ? 0 : (value - min) / (max - min);

  return (
    <View style={{ gap: spacing.xs }}>
      <View style={styles.levelHead}>
        <Text variant="bodyStrong" style={{ flex: 1 }}>
          {label}
        </Text>
        {value === null ? (
          <Text variant="small" color={optional ? colors.textMuted : colors.action}>
            {optional ? 'Facultatif' : 'Touche la ligne'}
          </Text>
        ) : (
          <View style={styles.levelValue}>
            <Text variant="figureSmall" tabular>
              {value}
            </Text>
            {words && (
              <Text variant="small" muted>
                {words}
              </Text>
            )}
          </View>
        )}
        {optional && value !== null && (
          <Pressable accessibilityRole="button" accessibilityLabel={`Effacer ${label}`} onPress={() => onChange(null)} hitSlop={10} style={styles.clear}>
            <Ionicons name="close" size={18} color={colors.textMuted} />
          </Pressable>
        )}
      </View>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: described }}
        accessibilityHint="Balaye vers le haut ou le bas pour ajuster"
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => {
          const cur = value ?? Math.round((min + max) / 2);
          if (e.nativeEvent.actionName === 'increment') onChange(Math.min(max, value === null ? cur : cur + 1));
          if (e.nativeEvent.actionName === 'decrement') onChange(Math.max(min, value === null ? cur : cur - 1));
        }}
        onLayout={(e) => (width.current = Math.max(1, e.nativeEvent.layout.width))}
        style={styles.trackArea}
        {...pan.panHandlers}
      >
        <View pointerEvents="none" style={[styles.track, value === null && styles.trackEmpty]}>
          {value !== null && <View style={[styles.fill, { width: `${ratio * 100}%`, backgroundColor: color }]} />}
        </View>
        <View pointerEvents="none" style={styles.ticks}>
          {Array.from({ length: max - min + 1 }, (_, i) => (
            <View key={i} style={[styles.tickDot, value !== null && i + min <= value && { backgroundColor: colors.raised }]} />
          ))}
        </View>
        {value !== null && <View pointerEvents="none" style={[styles.thumb, { left: `${ratio * 100}%`, borderColor: color }]} />}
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
        tick();
        onPress?.();
      }}
      hitSlop={{ top: 4, bottom: 4 }}
      style={({ pressed }) => [styles.chip, selected && styles.chipOn, pressed && !selected && { backgroundColor: colors.sunk }]}
    >
      {selected ? (
        <Ionicons name="checkmark" size={15} color={colors.onAction} />
      ) : (
        icon && <Ionicons name={icon} size={15} color={colors.textMuted} />
      )}
      <Text variant="small" color={selected ? colors.onAction : colors.text}>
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
    <View style={{ gap: spacing.md }}>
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
            selectionColor={colors.action}
            onSubmitEditing={add}
            returnKeyType="done"
            maxLength={48}
            accessibilityLabel={customPlaceholder}
            style={styles.input}
          />
          <Pressable accessibilityRole="button" accessibilityLabel="Ajouter" onPress={add} style={styles.adorn}>
            <Ionicons name="add" size={24} color={colors.action} />
          </Pressable>
        </View>
      )}
    </View>
  );
}

export function Segmented<T extends string>({ options, value, onChange, label }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label?: string }) {
  return (
    <View style={styles.segment} accessibilityRole="tablist" accessibilityLabel={label}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={o.label}
            onPress={() => {
              tick();
              onChange(o.value);
            }}
            style={[styles.segmentItem, active && styles.segmentActive]}
          >
            <Text variant={active ? 'smallStrong' : 'small'} color={active ? colors.text : colors.textMuted} numberOfLines={1}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ToggleRow({ label, description, value, onChange, last }: { label: string; description?: string; value: boolean; onChange: (v: boolean) => void; last?: boolean }) {
  return (
    <View style={[styles.toggle, !last && styles.toggleLine]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text>{label}</Text>
        {description && (
          <Text variant="small" muted>
            {description}
          </Text>
        )}
      </View>
      <Switch
        accessibilityLabel={label}
        accessibilityHint={description}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.action, false: colors.hairlineStrong }}
        thumbColor={Platform.OS === 'android' ? colors.raised : undefined}
        ios_backgroundColor={colors.hairlineStrong}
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
    borderWidth: 1,
    borderColor: colors.hairline,
    backgroundColor: colors.raised,
    paddingHorizontal: spacing.md,
  },
  input: { flex: 1, fontFamily: fonts.body, fontSize: 17, color: colors.text, paddingVertical: spacing.sm },
  adorn: { width: HIT, height: HIT, alignItems: 'center', justifyContent: 'center' },
  errorRow: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  levelHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  levelValue: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  clear: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  trackArea: { height: HIT, justifyContent: 'center' },
  track: { height: 10, borderRadius: 5, backgroundColor: colors.sunk, overflow: 'hidden' },
  trackEmpty: { backgroundColor: 'transparent', borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.hairlineStrong },
  fill: { height: '100%', borderRadius: 5 },
  ticks: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 2 },
  tickDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: colors.hairlineStrong },
  thumb: { position: 'absolute', width: 28, height: 28, marginLeft: -14, borderRadius: 14, backgroundColor: colors.raised, borderWidth: 3 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
  },
  chipOn: { backgroundColor: colors.action, borderColor: colors.action },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  segment: { flexDirection: 'row', backgroundColor: colors.sunk, borderRadius: radii.pill, padding: 3 },
  segmentItem: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill, paddingHorizontal: spacing.xs },
  segmentActive: { backgroundColor: colors.raised, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.hairlineStrong },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: HIT + 8, paddingVertical: spacing.sm },
  toggleLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.hairline },
});
