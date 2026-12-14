import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { formatRating, ratingColor } from '@/utils/rating';
import { fonts, radius } from '@/theme/tokens';

type Props = {
  value: number | null | undefined;
  size?: 'sm' | 'md' | 'lg';
  /** The badge hugs the start of its container; pass { alignSelf: 'center' } to center it. */
  style?: StyleProp<ViewStyle>;
};

const sizes = {
  sm: { fontSize: 13, lineHeight: 18, paddingH: 6, paddingV: 2 },
  md: { fontSize: 16, lineHeight: 22, paddingH: 8, paddingV: 3 },
  lg: { fontSize: 28, lineHeight: 36, paddingH: 12, paddingV: 4 },
};

/** "8.3" pill colored on the red → green rating scale. */
export function RatingBadge({ value, size = 'md', style }: Props) {
  const { colors } = useTheme();
  const s = sizes[size];
  const hasValue = value != null && Number.isFinite(value);
  return (
    <View
      accessibilityLabel={hasValue ? `Rated ${formatRating(value)} out of 10` : 'No rating'}
      style={[
        styles.badge,
        {
          backgroundColor: hasValue ? ratingColor(value) : colors.surfaceRaised,
          paddingHorizontal: s.paddingH,
          paddingVertical: s.paddingV,
        },
        style,
      ]}>
      <AppText style={[styles.text, { fontSize: s.fontSize, lineHeight: s.lineHeight }, !hasValue && { color: colors.textSecondary }]}>
        {formatRating(value)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { borderRadius: radius.sm, alignSelf: 'flex-start' },
  text: { color: '#17110F', fontFamily: fonts.semibold, fontVariant: ['tabular-nums'] },
});
