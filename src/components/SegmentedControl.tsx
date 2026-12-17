import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import { mixColors } from '@/utils/color';

type Option<T extends string> = {
  value: T;
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  /** A number after the label, in its own small pill (such as how many people are in a list). */
  count?: number;
};

type Props<T extends string> = {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
};

/** A pill-shaped track; the chosen option is a filled accent pill. Options can carry a count. */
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
            accessibilityLabel={opt.count != null ? `${opt.label}, ${opt.count}` : opt.label}
            onPress={() => onChange(opt.value)}
            // 34 tall to stay compact; the touch area reaches 44.
            hitSlop={{ top: 5, bottom: 5 }}
            style={[styles.segment, selected && { backgroundColor: colors.accent }]}>
            {opt.icon && <Ionicons name={opt.icon} size={14} color={fg} />}
            <AppText style={[styles.label, { color: fg }]}>{opt.label}</AppText>
            {opt.count != null && (
              // On the chosen segment, the label's colour washed into the accent; elsewhere, the page
              // surface, a step lighter than the track.
              <View
                style={[
                  styles.count,
                  { backgroundColor: selected ? mixColors(colors.accent, colors.onAccent, 0.22) : colors.surface },
                ]}>
                <AppText style={[styles.countText, { color: selected ? colors.onAccent : colors.text }]}>
                  {opt.count}
                </AppText>
              </View>
            )}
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
  count: { minWidth: 20, height: 20, paddingHorizontal: 6, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  // Tabular figures, so a count changing from 9 to 10 doesn't nudge the label.
  countText: { fontFamily: fonts.bold, fontSize: 11, lineHeight: 14, fontVariant: ['tabular-nums'] },
});
