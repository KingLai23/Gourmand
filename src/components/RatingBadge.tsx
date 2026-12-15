import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';
import { deepen } from '@/utils/color';
import { formatRating, ratingColor, ratingLabel } from '@/utils/rating';

type Props = {
  value: number | null | undefined;
  size?: 'sm' | 'md' | 'ml' | 'lg';
  /** Show the score's band name ("Solid pick") under the number. */
  showLabel?: boolean;
  /** Degrees to turn the badge, like a sticker slapped on. Defaults to a slight tilt from md up. */
  tilt?: number;
  /** The badge hugs the start of its container; pass { alignSelf: 'center' } to center it. */
  style?: StyleProp<ViewStyle>;
};

const sizes = {
  sm: { fontSize: 13, lineHeight: 17, paddingH: 7, paddingV: 2, radius: 8, lip: 2 },
  md: { fontSize: 17, lineHeight: 22, paddingH: 9, paddingV: 3, radius: 10, lip: 3 },
  // Between md and lg: the score on the photo of Home's review previews.
  ml: { fontSize: 20, lineHeight: 26, paddingH: 10, paddingV: 3, radius: 11, lip: 3 },
  lg: { fontSize: 24, lineHeight: 30, paddingH: 12, paddingV: 3, radius: 12, lip: 3 },
};

/** Badge text stays dark on every band color, in both themes. */
const INK = '#17110F';

/** The score as a colored sticker, on the fixed red → green rating scale. */
export function RatingBadge({ value, size = 'md', showLabel, tilt, style }: Props) {
  const { colors } = useTheme();
  const s = sizes[size];
  const hasValue = value != null && Number.isFinite(value);
  const bg = hasValue ? ratingColor(value) : colors.surfaceRaised;
  const angle = tilt ?? (size === 'sm' ? 0 : -3);
  return (
    <View
      accessible
      accessibilityLabel={
        hasValue ? `Rated ${formatRating(value)} out of 10, ${ratingLabel(value)}` : 'No rating'
      }
      style={[
        styles.badge,
        {
          backgroundColor: bg,
          borderRadius: s.radius,
          borderBottomWidth: s.lip,
          borderBottomColor: deepen(bg, 0.22),
          paddingHorizontal: s.paddingH,
          paddingTop: s.paddingV,
          paddingBottom: Math.max(0, s.paddingV - 1),
          transform: angle ? [{ rotate: `${angle}deg` }] : undefined,
        },
        style,
      ]}>
      <AppText
        style={[
          styles.score,
          { fontSize: s.fontSize, lineHeight: s.lineHeight, color: hasValue ? INK : colors.textSecondary },
        ]}>
        {formatRating(value)}
      </AppText>
      {showLabel && hasValue && <AppText style={styles.label}>{ratingLabel(value)}</AppText>}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', alignItems: 'center' },
  score: { fontFamily: fonts.bold, fontVariant: ['tabular-nums'] },
  label: {
    color: INK,
    fontFamily: fonts.semibold,
    fontSize: 8,
    lineHeight: 11,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginTop: -2,
    marginBottom: 2,
  },
});
