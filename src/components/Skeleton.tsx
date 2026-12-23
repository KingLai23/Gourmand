import { useEffect, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { COMPACT_REVIEW_WIDTH } from '@/components/ReviewCard';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

/**
 * Grey stand-ins the size of the cards they replace, so Home doesn't jump when a section loads.
 * They breathe slowly (and hold still with Reduce Motion), and read out as one "Loading" for screen readers.
 */
export function Pulse({ label, style, children }: { label: string; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (reduceMotion) return;
    opacity.value = withRepeat(withTiming(0.55, { duration: 900, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [opacity, reduceMotion]);
  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      style={[style, animated]}>
      {children}
    </Animated.View>
  );
}

export function Bone({ width, height, round }: { width: DimensionValue; height: number; round?: number }) {
  const { colors } = useTheme();
  return <View style={{ width, height, borderRadius: round ?? radius.sm, backgroundColor: colors.surfaceRaised }} />;
}

/** A row of compact review cards: banner, name, author, place, four bars. */
export function ReviewRowSkeleton() {
  const { colors } = useTheme();
  return (
    <Pulse label="Loading reviews">
      <ScrollView horizontal scrollEnabled={false} showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.row}>
        {[0, 1].map((i) => (
          <View key={i} style={[styles.reviewCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Bone width="100%" height={120} round={0} />
            <View style={styles.reviewBody}>
              <Bone width="60%" height={16} />
              <Bone width="35%" height={12} />
              <Bone width="50%" height={12} />
            </View>
            <View style={styles.bars}>
              {[0, 1, 2, 3].map((b) => (
                <View key={b} style={styles.bar}>
                  <Bone width="70%" height={11} />
                  <Bone width="100%" height={5} round={radius.pill} />
                </View>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </Pulse>
  );
}

/** Full review cards, stacked (a restaurant page): avatar, name and date, the four bars, text. */
export function ReviewListSkeleton() {
  const { colors } = useTheme();
  return (
    <Pulse label="Loading reviews" style={styles.list}>
      {[0, 1].map((i) => (
        <View key={i} style={[styles.fullCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.fullHeader}>
            <Bone width={40} height={40} round={20} />
            <View style={styles.fullHeaderText}>
              <Bone width="45%" height={15} />
              <Bone width="30%" height={11} />
            </View>
            <Bone width={46} height={28} round={10} />
          </View>
          <View style={[styles.bars, styles.fullBars]}>
            {[0, 1, 2, 3].map((b) => (
              <View key={b} style={styles.bar}>
                <Bone width="70%" height={11} />
                <Bone width="100%" height={5} round={radius.pill} />
              </View>
            ))}
          </View>
          <Bone width="90%" height={12} />
          <Bone width="60%" height={12} />
        </View>
      ))}
    </Pulse>
  );
}

/** People: rows the size of FollowRow / PersonRow (picture, name, a line or two under it). */
export function PersonListSkeleton({ rows = 5, label = 'Loading people' }: { rows?: number; label?: string }) {
  const { colors } = useTheme();
  return (
    <Pulse label={label} style={styles.placeList}>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={[styles.personRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Bone width={48} height={48} round={24} />
          <View style={styles.fullHeaderText}>
            <Bone width="45%" height={15} />
            <Bone width="65%" height={12} />
          </View>
        </View>
      ))}
    </Pulse>
  );
}

/** The Restaurants list: rows the size of RestaurantCard (cover, name, place, score sticker). */
export function RestaurantListSkeleton({ ranked }: { ranked?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pulse label="Loading restaurants" style={styles.placeList}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <View key={i} style={[styles.placeRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {ranked && <Bone width={18} height={18} />}
          <Bone width={56} height={56} round={radius.md} />
          <View style={styles.fullHeaderText}>
            <Bone width="60%" height={15} />
            <Bone width="40%" height={11} />
          </View>
          <Bone width={44} height={28} round={10} />
        </View>
      ))}
    </Pulse>
  );
}

/** The watchlist's row of small place cards. */
export function WatchlistSkeleton() {
  return (
    <Pulse label="Loading your watchlist">
      <View style={[styles.row, styles.bleed]}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={styles.watchTile}>
            <Bone width={128} height={96} round={radius.md} />
            <Bone width="75%" height={14} />
            <Bone width="45%" height={11} />
          </View>
        ))}
      </View>
    </Pulse>
  );
}

/** The Top 10: the spotlight card, then the start of the row of smaller cards. */
export function ChartSkeleton() {
  const { colors } = useTheme();
  return (
    <Pulse label="Loading this week’s Top 10" style={styles.chart}>
      <View style={[styles.spotlight, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Bone width="100%" height={164} round={0} />
        <View style={styles.spotlightBody}>
          <Bone width="40%" height={14} />
          <Bone width="65%" height={22} />
          <Bone width="50%" height={12} />
        </View>
      </View>
      <View style={[styles.row, styles.bleed]}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={styles.chartCard}>
            <Bone width={150} height={100} round={radius.md} />
            <Bone width="70%" height={14} />
            <Bone width="45%" height={11} />
          </View>
        ))}
      </View>
    </Pulse>
  );
}

const styles = StyleSheet.create({
  bleed: { marginHorizontal: -spacing.lg },
  row: { flexDirection: 'row', paddingHorizontal: spacing.lg, gap: spacing.md, overflow: 'hidden' },
  reviewCard: {
    width: COMPACT_REVIEW_WIDTH,
    // The compact ReviewCard's height: banner 120, details 64, two rows of bars 62, gaps and padding.
    height: 282,
    borderRadius: radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
    gap: spacing.sm + 2,
  },
  reviewBody: { paddingHorizontal: spacing.md + 2, gap: 7 },
  bars: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: spacing.lg,
    rowGap: spacing.sm + 2,
    paddingHorizontal: spacing.md + 2,
    marginTop: 4,
  },
  bar: { flexGrow: 1, flexBasis: '40%', gap: 6 },
  list: { gap: spacing.md },
  fullCard: { gap: spacing.sm + 2, padding: spacing.md + 2, borderRadius: radius.lg, borderWidth: 1 },
  fullHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  fullHeaderText: { flex: 1, gap: 6 },
  fullBars: { paddingHorizontal: 0, marginTop: 0 },
  placeList: { gap: spacing.sm },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  placeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingLeft: spacing.md,
    paddingRight: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  chart: { gap: spacing.md },
  spotlight: { borderRadius: radius.lg, borderWidth: 1, overflow: 'hidden', height: 348 },
  spotlightBody: { padding: spacing.lg, gap: 10 },
  chartCard: { width: 150, gap: 6 },
  watchTile: { width: 128, gap: 6 },
});
