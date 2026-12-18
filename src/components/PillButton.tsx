import type { ComponentProps } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

type Props = {
  label: string;
  icon?: ComponentProps<typeof Ionicons>['name'];
  /** What a screen reader says, when the label alone doesn't say who it's about. */
  accessibilityLabel?: string;
  loading?: boolean;
  onPress: () => void;
};

/**
 * A small filled accent pill for the main action on the right of a person's row (Follow, Accept):
 * 36 tall to sit in the row, 44 to touch.
 */
export function PillButton({ label, icon, accessibilityLabel, loading, onPress }: Props) {
  const { colors } = useTheme();
  const fg = colors.onAccent;
  return (
    <Pressable
      onPress={onPress}
      disabled={loading}
      hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ busy: loading }}
      style={({ pressed }) => [
        styles.pill,
        { backgroundColor: colors.accent, opacity: pressed || loading ? 0.7 : 1 },
      ]}>
      {/* While loading, the label stays laid out (hidden) under the spinner, so the pill keeps its
          width (user request 2026-12-17). */}
      <View style={[styles.content, loading && styles.hidden]}>
        {icon && <Ionicons name={icon} size={14} color={fg} />}
        <AppText variant="label" style={{ color: fg }}>
          {label}
        </AppText>
      </View>
      {loading && (
        <View style={styles.spinner}>
          <ActivityIndicator size="small" color={colors.onAccent} />
        </View>
      )}
    </Pressable>
  );
}

/**
 * A round 36 outlined icon button for a row's secondary action, such as declining a request or
 * taking back your own (44 to touch).
 */
export function RoundIconButton({
  icon,
  accessibilityLabel,
  loading,
  disabled,
  onPress,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  accessibilityLabel: string;
  loading?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ busy: loading, disabled: disabled || loading }}
      style={({ pressed }) => [
        styles.round,
        { borderColor: colors.border, backgroundColor: pressed ? colors.surfaceRaised : colors.surface },
      ]}>
      {loading ? (
        <ActivityIndicator size="small" color={colors.textMuted} />
      ) : (
        <Ionicons name={icon} size={18} color={colors.textSecondary} />
      )}
    </Pressable>
  );
}

/** A state shown where a button would be, such as "Following" or "Requested": not a button. */
export function PillStatus({
  label,
  icon,
  accessibilityLabel,
}: {
  label: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.status} accessible accessibilityLabel={accessibilityLabel ?? label}>
      <Ionicons name={icon} size={15} color={colors.textMuted} />
      <AppText variant="label" color="textMuted">
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minWidth: 72,
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
  },
  content: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  hidden: { opacity: 0 },
  spinner: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  status: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.sm },
  round: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
