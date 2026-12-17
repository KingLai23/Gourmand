import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Ionicons from '@expo/vector-icons/Ionicons';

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

const PAD = 3;

/**
 * A pill-shaped track; the chosen option is a filled accent pill. Options can carry a count.
 * The pill slides to the option you tap, as the tab bar's capsule does (user request 2026-12-17):
 * the same 300 ms ease-out, and with Reduce Motion on it moves there at once. Each option's
 * colours follow the pill, turning as it passes under them, so a label is never white on the track.
 */
export function SegmentedControl<T extends string>({ options, value, onChange }: Props<T>) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  // Options share the track equally, so the pill's place is the chosen index times one width.
  const [trackWidth, setTrackWidth] = useState(0);
  const segment = trackWidth > 0 ? (trackWidth - PAD * 2) / options.length : 0;
  const index = Math.max(
    options.findIndex((o) => o.value === value),
    0,
  );
  const x = useSharedValue(index * segment);
  // The width the pill was last placed at: the first placement, and a new width (rotation), jump;
  // only a new choice at the same width slides.
  const placedAt = useRef(0);
  useEffect(() => {
    if (!segment) return;
    const to = index * segment;
    const slide = !reduceMotion && placedAt.current === segment;
    x.set(slide ? withTiming(to, { duration: 300, easing: Easing.out(Easing.cubic) }) : to);
    placedAt.current = segment;
  }, [index, segment, reduceMotion, x]);
  const pillStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  return (
    <View
      accessibilityRole="radiogroup"
      onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
      style={[styles.track, { backgroundColor: colors.surfaceRaised }]}>
      {/* Until the track is measured, the chosen segment paints its own pill. */}
      {segment > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[styles.pill, { width: segment, backgroundColor: colors.accent }, pillStyle]}
        />
      )}
      {options.map((opt, i) => (
        <Segment
          key={opt.value}
          option={opt}
          selected={i === index}
          position={i}
          segment={segment}
          x={x}
          onPress={() => onChange(opt.value)}
        />
      ))}
    </View>
  );
}

function Segment<T extends string>({
  option,
  selected,
  position,
  segment,
  x,
  onPress,
}: {
  option: Option<T>;
  selected: boolean;
  position: number;
  /** One option's width; 0 until the track is measured. */
  segment: number;
  x: SharedValue<number>;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const countOn = mixColors(colors.accent, colors.onAccent, 0.22);
  const on = selected ? 1 : 0;

  // How much of the pill sits under this option: 1 when it's here, 0 once it's a width away.
  const textStyle = useAnimatedStyle(() => {
    const p = segment ? Math.max(0, 1 - Math.abs(x.get() - position * segment) / segment) : on;
    return { color: interpolateColor(p, [0, 1], [colors.textSecondary, colors.onAccent]) };
  });
  const countStyle = useAnimatedStyle(() => {
    const p = segment ? Math.max(0, 1 - Math.abs(x.get() - position * segment) / segment) : on;
    // On the chosen segment, the label's colour washed into the accent; elsewhere, the page
    // surface, a step lighter than the track.
    return { backgroundColor: interpolateColor(p, [0, 1], [colors.surface, countOn]) };
  });
  const countTextStyle = useAnimatedStyle(() => {
    const p = segment ? Math.max(0, 1 - Math.abs(x.get() - position * segment) / segment) : on;
    return { color: interpolateColor(p, [0, 1], [colors.text, colors.onAccent]) };
  });
  const iconOnStyle = useAnimatedStyle(() => ({
    opacity: segment ? Math.max(0, 1 - Math.abs(x.get() - position * segment) / segment) : on,
  }));

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={option.count != null ? `${option.label}, ${option.count}` : option.label}
      onPress={onPress}
      // 34 tall to stay compact; the touch area reaches 44.
      hitSlop={{ top: 5, bottom: 5 }}
      style={[styles.segment, selected && !segment && { backgroundColor: colors.accent }]}>
      {option.icon && (
        // Two icons, one per colour, cross-fading as the pill passes.
        <View>
          <Ionicons name={option.icon} size={14} color={colors.textSecondary} />
          <Animated.View style={[StyleSheet.absoluteFill, iconOnStyle]}>
            <Ionicons name={option.icon} size={14} color={colors.onAccent} />
          </Animated.View>
        </View>
      )}
      <Animated.Text style={[styles.label, textStyle]}>{option.label}</Animated.Text>
      {option.count != null && (
        <Animated.View style={[styles.count, countStyle]}>
          <Animated.Text style={[styles.countText, countTextStyle]}>{option.count}</Animated.Text>
        </Animated.View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', padding: PAD, borderRadius: radius.pill },
  pill: { position: 'absolute', top: PAD, bottom: PAD, left: PAD, borderRadius: radius.pill },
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
