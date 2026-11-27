import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import type { ContactMode } from '@/api/types';
import { Text } from '@/components/ui';
import { colors, HIT, radii, spacing } from '@/theme/tokens';
import { dial, type DialOutcome } from '@/utils/call';

interface Props {
  /** e.g. "Appeler le SAMU" */
  label: string;
  phone: string;
  /** Shown under the number, e.g. "SAMU (urgences médicales)" */
  name?: string;
  mode?: ContactMode;
  /** Text shown when the device cannot place calls (from the crisis file). */
  fallback: string;
  /** prominent = the medical emergency line, the first thing on screen */
  prominent?: boolean;
}

/**
 * One emergency number. Pressing it opens the phone app with the number filled in; the
 * user presses Call. The number itself is always written in full, so it can be dialled
 * from another phone when this device cannot call. Never says the call was made.
 */
export function EmergencyCallButton({ label, phone, name, mode = 'call', fallback, prominent }: Props) {
  const [outcome, setOutcome] = useState<DialOutcome | null>(null);
  const fullLabel = `${label} — ${phone}`;
  const fg = prominent ? '#FFFFFF' : colors.danger;

  async function onPress() {
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => undefined);
    setOutcome(await dial(phone, mode));
  }

  return (
    <View style={{ gap: spacing.sm }}>
      <Pressable
        accessibilityRole={Platform.OS === 'web' ? 'link' : 'button'}
        accessibilityLabel={fullLabel}
        accessibilityHint={mode === 'sms' ? 'Ouvre tes messages avec ce numéro' : 'Ouvre ton téléphone avec ce numéro déjà composé'}
        onPress={onPress}
        testID={`call-${phone}`}
        style={({ pressed }) => [
          styles.base,
          prominent ? styles.prominent : styles.outline,
          pressed && { opacity: 0.85 },
        ]}
      >
        <Ionicons name={mode === 'sms' ? 'chatbox-ellipses' : 'call'} size={prominent ? 28 : 20} color={fg} />
        <View style={{ flex: 1 }}>
          {/* The number is written large beside the label; screen readers get "label — number" once */}
          <Text variant={prominent ? 'title' : 'bodyStrong'} color={fg} accessibilityElementsHidden importantForAccessibility="no">
            {label}
          </Text>
          {name && (
            <Text variant="small" color={fg} style={{ opacity: 0.9 }}>
              {name}
            </Text>
          )}
        </View>
        <Text variant={prominent ? 'figure' : 'figureSmall'} color={fg} tabular selectable accessibilityElementsHidden importantForAccessibility="no">
          {phone}
        </Text>
      </Pressable>

      {outcome === 'dialer_opened' && (
        <Text variant="small" muted accessibilityLiveRegion="polite" accessibilityRole="alert">
          {mode === 'sms'
            ? `Tes messages se sont ouverts avec le ${phone}. Écris ton message puis envoie-le.`
            : `Ton téléphone affiche le ${phone}. Appuie sur « Appeler » pour joindre les secours.`}
        </Text>
      )}
      {outcome === 'link_followed' && (
        <Text variant="small" muted accessibilityLiveRegion="polite" accessibilityRole="alert">
          {`Si rien ne s’ouvre, compose le ${phone} depuis ton téléphone. ${fallback}`}
        </Text>
      )}
      {outcome === 'unavailable' && (
        <Text variant="smallStrong" color={colors.danger} accessibilityLiveRegion="assertive" accessibilityRole="alert">
          {`Cet appareil ne peut pas ouvrir le téléphone. Compose le ${phone}. ${fallback}`}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: HIT + 12,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  prominent: { backgroundColor: colors.danger, minHeight: 96 },
  outline: { borderWidth: 1.5, borderColor: colors.danger, backgroundColor: colors.raised },
});
