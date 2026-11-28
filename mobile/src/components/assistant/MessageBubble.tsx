import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { AssistantMessage } from '@/api/types';
import { Text } from '@/components/ui';
import { EXERCISE_TITLES, SCOPE_LABEL } from '@/content/assistant';
import { colors, radii, spacing } from '@/theme/tokens';

/** Who wrote an assistant message, said plainly. A demo reply is never called AI. */
export function authorLabel(m: AssistantMessage): string {
  if (m.provider === 'safety') return 'Message de sécurité MoodBalance';
  if (m.provider === 'demo') return 'Réponse simulée · mode démo';
  return 'Assistant IA · peut se tromper';
}

export function MessageBubble({ message }: { message: AssistantMessage }) {
  const mine = message.role === 'user';
  const safety = message.provider === 'safety';

  return (
    <View style={[styles.row, mine ? styles.rowMine : styles.rowTheirs]}>
      <View
        accessible
        accessibilityLabel={mine ? `Toi : ${message.content}` : `${authorLabel(message)} : ${message.content}`}
        style={[styles.bubble, mine ? styles.mine : safety ? styles.safety : styles.theirs]}
      >
        <Text color={mine ? colors.onAction : colors.text} selectable>
          {message.content}
        </Text>
      </View>

      {!mine && (
        <View style={styles.meta}>
          <Text variant="caption" muted>
            {authorLabel(message)}
          </Text>
          {message.context_used.length > 0 && (
            <Text variant="caption" muted>
              {`A tenu compte de ${message.context_used.map((s) => SCOPE_LABEL[s]).join(', ')}, avec ton accord.`}
            </Text>
          )}
        </View>
      )}

      {!mine && message.suggestions.length > 0 && (
        <View style={styles.chips}>
          {message.suggestions
            .filter((slug) => EXERCISE_TITLES[slug])
            .map((slug) => (
              <Pressable
                key={slug}
                accessibilityRole="link"
                accessibilityLabel={`Ouvrir l’exercice ${EXERCISE_TITLES[slug]}`}
                onPress={() => router.push(`/wellness/${slug}`)}
                style={({ pressed }) => [styles.chip, pressed && { backgroundColor: colors.actionSoft }]}
              >
                <Ionicons name="leaf-outline" size={15} color={colors.action} />
                <Text variant="smallStrong" color={colors.action}>
                  {EXERCISE_TITLES[slug]}
                </Text>
              </Pressable>
            ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { marginVertical: spacing.xs, maxWidth: '100%' },
  rowMine: { alignItems: 'flex-end' },
  rowTheirs: { alignItems: 'flex-start' },
  bubble: { maxWidth: '86%', paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderRadius: radii.lg },
  mine: { backgroundColor: colors.action, borderBottomRightRadius: radii.sm },
  theirs: { backgroundColor: colors.raised, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.hairlineStrong, borderBottomLeftRadius: radii.sm },
  safety: { backgroundColor: colors.dangerSoft, borderWidth: 1, borderColor: colors.danger, borderBottomLeftRadius: radii.sm },
  meta: { marginTop: spacing.xs, marginLeft: spacing.xs, gap: 2, maxWidth: '86%' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
  },
});
