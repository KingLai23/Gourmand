import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, spacing } from '@/theme/tokens';
import type { RestaurantStats } from '@/types/models';
import { ensureContrast } from '@/utils/color';
import { formatRating, ratingColor } from '@/utils/rating';

type Props = {
  restaurants: RestaurantStats[];
  onPress: (restaurant: RestaurantStats) => void;
};

// Enough dots to cross any phone; the row clips what doesn't fit. Text dots, not a dotted
// border, because Android can't draw a dotted border on one side only.
const LEADER = ' .'.repeat(80);

/**
 * Top-rated restaurants laid out like a menu: number, name, a dotted leader, and the score where a
 * price would be. The city and review count sit underneath like a dish's description.
 */
export function TopRatedMenu({ restaurants, onPress }: Props) {
  const { colors } = useTheme();

  return (
    <View style={[styles.menu, { borderColor: colors.border }]}>
      {restaurants.map((r, i) => {
        const name = r.name ?? 'Unnamed place';
        const count = r.review_count ?? 0;
        const detail = [r.city, `${count} ${count === 1 ? 'review' : 'reviews'}`].filter(Boolean).join(' · ');
        const scoreColor =
          r.avg_overall == null ? colors.textMuted : ensureContrast(ratingColor(r.avg_overall), colors.background);

        return (
          <Pressable
            key={r.id ?? i}
            onPress={() => onPress(r)}
            accessibilityRole="button"
            accessibilityLabel={`Number ${i + 1}, ${name}, rated ${formatRating(r.avg_overall)}. ${detail}`}
            style={({ pressed }) => [styles.item, pressed && { backgroundColor: colors.surfaceRaised }]}>
            <AppText style={[styles.rank, { color: colors.accentText }]}>{i + 1}</AppText>
            <View style={styles.body}>
              <View style={styles.line}>
                <AppText style={styles.name} numberOfLines={1}>
                  {name}
                </AppText>
                <View style={styles.leader} importantForAccessibility="no-hide-descendants">
                  <AppText
                    numberOfLines={1}
                    ellipsizeMode="clip"
                    accessible={false}
                    style={[styles.dots, { color: colors.textMuted }]}>
                    {LEADER}
                  </AppText>
                </View>
                <AppText style={[styles.score, { color: scoreColor }]}>{formatRating(r.avg_overall)}</AppText>
              </View>
              <AppText variant="caption" color="textMuted" numberOfLines={1}>
                {detail}
              </AppText>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  menu: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: spacing.xs,
  },
  item: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingVertical: 10,
    minHeight: 48,
  },
  rank: { width: 20, fontFamily: fonts.semibold, fontSize: 15, lineHeight: 26, textAlign: 'right' },
  body: { flex: 1, gap: 1 },
  line: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xs },
  name: { flexShrink: 1, fontFamily: fonts.regular, fontSize: 18, lineHeight: 26 },
  leader: { flex: 1, minWidth: 16, overflow: 'hidden', marginBottom: 5 },
  dots: { fontSize: 13, lineHeight: 16, letterSpacing: 1 },
  score: { fontFamily: fonts.semibold, fontSize: 19, lineHeight: 26, fontVariant: ['tabular-nums'] },
});
