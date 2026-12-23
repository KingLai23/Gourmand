import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { RatingBadge } from '@/components/RatingBadge';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import { formatRating, ratingColor, ratingHistogram } from '@/utils/rating';

type Props = {
  overall: number | null;
  food: number | null;
  service: number | null;
  atmosphere: number | null;
  /** Null when no review rated it (it was added on 2026-12-22): shows a dash. */
  value: number | null;
  reviewCount: number;
  /** Every overall score, for the spread chart. */
  overallScores: number[];
};

/** The restaurant's average scores: a big overall badge, a ratings spread, and category bars. */
export function RatingBreakdown({ overall, food, service, atmosphere, value, reviewCount, overallScores }: Props) {
  const { colors } = useTheme();
  const bands = ratingHistogram(overallScores);
  const tallest = Math.max(1, ...bands);

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.top}>
        <View style={styles.overall}>
          {/* With its band name ("Solid pick"), like the Top 10's number one. */}
          <RatingBadge value={overall} size="lg" showLabel style={styles.centered} />
          <AppText variant="caption" color="textMuted">
            {reviewCount} {reviewCount === 1 ? 'review' : 'reviews'}
          </AppText>
        </View>

        {/* Ratings spread: how many overall scores fall in each band, 0 → 10. */}
        <View
          style={styles.spread}
          accessible
          accessibilityLabel={`Ratings spread: ${bands
            .map((n, i) => (n ? `${n} rated ${i} to ${i === 9 ? 10 : i + 0.9}` : null))
            .filter(Boolean)
            .join(', ')}`}>
          <View style={styles.bars}>
            {bands.map((n, i) => (
              <View key={i} style={styles.barSlot}>
                <View
                  style={[
                    styles.bar,
                    {
                      height: n ? `${Math.max(8, (n / tallest) * 100)}%` : 2,
                      backgroundColor: n ? ratingColor(i + 0.5) : colors.border,
                    },
                  ]}
                />
              </View>
            ))}
          </View>
          <View style={styles.axis}>
            <AppText variant="caption" color="textMuted">
              0
            </AppText>
            <AppText variant="caption" color="textMuted">
              10
            </AppText>
          </View>
        </View>
      </View>

      <View style={styles.categories}>
        <CategoryBar label="Food" value={food} />
        <CategoryBar label="Service" value={service} />
        <CategoryBar label="Atmosphere" value={atmosphere} />
        <CategoryBar label="Value" value={value} />
      </View>
    </View>
  );
}

function CategoryBar({ label, value }: { label: string; value: number | null }) {
  const { colors } = useTheme();
  const pct = value == null ? 0 : (value / 10) * 100;
  return (
    <View style={styles.catRow} accessible accessibilityLabel={value == null ? `${label} not rated` : `${label} ${formatRating(value)} out of 10`}>
      <AppText color="textSecondary" style={styles.catLabel}>
        {label}
      </AppText>
      <View style={[styles.track, { backgroundColor: colors.surfaceRaised }]}>
        {value != null && (
          <View style={[styles.fill, { width: `${pct}%`, backgroundColor: ratingColor(value) }]} />
        )}
      </View>
      <AppText style={styles.catValue}>
        {formatRating(value)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  centered: { alignSelf: 'center' },
  card: {
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
  },
  top: { flexDirection: 'row', gap: spacing.lg, alignItems: 'stretch' },
  overall: { alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  spread: { flex: 1, gap: 2 },
  bars: { flex: 1, minHeight: 64, flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  barSlot: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  bar: { borderRadius: 2 },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
  categories: { gap: spacing.sm },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  // The same size as the scores on review cards, so four rows stay compact. The bar and number share the other 60%.
  catLabel: { width: '40%', fontFamily: fonts.medium, fontSize: 12, lineHeight: 16 },
  track: { flex: 1, height: 6, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
  catValue: {
    width: 28,
    textAlign: 'right',
    fontFamily: fonts.bold,
    fontSize: 12,
    lineHeight: 16,
    fontVariant: ['tabular-nums'],
  },
});
