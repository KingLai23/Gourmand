import type { ComponentProps } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import { deepen, readableTextOn } from '@/utils/color';

type Props = {
  label: string;
  onPress: () => void;
  /** primary: filled accent. secondary: outlined. danger: filled red. quietDanger: outlined, red text. */
  variant?: 'primary' | 'secondary' | 'danger' | 'quietDanger';
  icon?: ComponentProps<typeof Ionicons>['name'];
  /** After the label, such as a chevron on a button that opens a menu. */
  trailingIcon?: ComponentProps<typeof Ionicons>['name'];
  accessibilityHint?: string;
  loading?: boolean;
  disabled?: boolean;
  /** A smaller pill, for buttons beside a heading. */
  compact?: boolean;
  /** A width the button never goes under, so a button that changes label keeps one size. */
  minWidth?: number;
};

/**
 * A pill button. Filled buttons sit on a darker edge, like a sticker on the page, and press
 * down into it.
 */
export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  trailingIcon,
  accessibilityHint,
  loading,
  disabled,
  compact,
  minWidth,
}: Props) {
  const { colors } = useTheme();
  const filled = variant === 'primary' || variant === 'danger';
  const bg = variant === 'primary' ? colors.accent : variant === 'danger' ? colors.danger : colors.surface;
  // onAccent is worked out for the accent, so the red danger fill needs its own readable text color.
  const fg =
    variant === 'danger'
      ? readableTextOn(colors.danger)
      : filled
        ? colors.onAccent
        : variant === 'quietDanger'
          ? colors.danger
          : colors.text;
  const isDisabled = disabled || loading;
  const lip = 3;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        compact && styles.compact,
        minWidth != null && { minWidth },
        filled
          ? {
              backgroundColor: bg,
              borderBottomWidth: pressed ? 1 : lip,
              borderBottomColor: deepen(bg, 0.3),
              transform: [{ translateY: pressed ? lip - 1 : 0 }],
            }
          : {
              backgroundColor: pressed ? colors.surfaceRaised : bg,
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: colors.border,
            },
        { opacity: isDisabled ? 0.5 : 1 },
      ]}>
      {/* While loading, the label stays laid out (hidden) under the spinner, so the button keeps
          its width (user request 2026-12-17: Follow shrank to a spinner-sized pill). */}
      <View style={[styles.row, loading && styles.hidden]}>
        {icon && <Ionicons name={icon} size={compact ? 15 : 18} color={fg} />}
        <AppText style={[styles.label, compact && styles.compactLabel, { color: fg }]}>{label}</AppText>
        {trailingIcon && <Ionicons name={trailingIcon} size={compact ? 13 : 15} color={fg} style={styles.trailing} />}
      </View>
      {loading && (
        <View style={styles.spinner}>
          <ActivityIndicator color={fg} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 46,
    paddingHorizontal: spacing.lg + 4,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compact: { minHeight: 36, paddingHorizontal: spacing.md + 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  hidden: { opacity: 0 },
  spinner: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  // A trailing chevron sits closer to its label than a leading icon does.
  trailing: { marginLeft: -2 },
  label: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20 },
  compactLabel: { fontSize: 14, lineHeight: 18 },
});
