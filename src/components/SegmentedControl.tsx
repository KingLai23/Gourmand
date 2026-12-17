import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

type Option<T extends string> = {
  value: T;
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
};

type Props<T extends string> = {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
};

/** A pill-shaped track; the chosen option is a filled accent pill. */
export function SegmentedControl<T extends string>({ options, value, onChange }: Props<T>) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="radiogroup" style={[styles.track, { backgroundColor: colors.surfaceRaised }]}>
      {options.map((opt) => {
        const selected = opt.value === value;
        const fg = selected ? colors.onAccent : colors.textSecondary;
        return (
          <Pressable
            key={opt.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={opt.label}
            onPress={() => onChange(opt.value)}
            // 34 tall to stay compact; the touch area reaches 44.
            hitSlop={{ top: 5, bottom: 5 }}
            style={[styles.segment, selected && { backgroundColor: colors.accent }]}>
            {opt.icon && <Ionicons name={opt.icon} size={14} color={fg} />}
            <AppText style={[styles.label, { color: fg }]}>{opt.label}</AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', padding: 3, borderRadius: radius.pill },
  segment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
  },
  label: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 17 },
});
