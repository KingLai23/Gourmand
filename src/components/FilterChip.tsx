import { Pressable, StyleSheet } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

type Props = {
  label: string;
  selected: boolean;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  /**
   * A filter that's on and comes off with a tap (the Restaurants tab's active filters): a ✕ after
   * the label, and it reads as "Remove filter …".
   */
  removable?: boolean;
};

/** An on/off filter, like "With photos". */
export function FilterChip({ label, selected, onPress, icon, removable }: Props) {
  const { colors } = useTheme();
  const fg = selected ? colors.onAccent : colors.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={removable ? 'button' : 'checkbox'}
      accessibilityState={removable ? undefined : { checked: selected }}
      accessibilityLabel={removable ? `Remove filter ${label}` : label}
      hitSlop={{ top: 4, bottom: 4 }}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? colors.accent : pressed ? colors.surfaceRaised : colors.surface,
          borderColor: selected ? colors.accent : colors.border,
          opacity: selected && pressed ? 0.85 : 1,
        },
      ]}>
      {icon && <Ionicons name={icon} size={14} color={selected ? fg : colors.accentText} />}
      <AppText style={[styles.label, { color: fg }]}>{label}</AppText>
      {removable && <Ionicons name="close" size={14} color={fg} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  label: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 17 },
});
