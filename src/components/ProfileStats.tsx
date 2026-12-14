import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { RatingBadge } from '@/components/RatingBadge';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import type { ProfileStats as Stats } from '@/utils/profileStats';

/** Review count, average overall score and most-reviewed city, as three tiles. */
export function ProfileStats({ stats, loading }: { stats: Stats; loading?: boolean }) {
  return (
    <View style={styles.stats}>
      <StatTile label={stats.reviewCount === 1 ? 'Review' : 'Reviews'}>
        <AppText variant="title">{loading ? '–' : stats.reviewCount}</AppText>
      </StatTile>
      <StatTile label="Avg score">
        {stats.averageOverall === null ? (
          <AppText variant="title" color="textMuted">
            –
          </AppText>
        ) : (
          <RatingBadge value={stats.averageOverall} size="lg" style={styles.centered} />
        )}
      </StatTile>
      <StatTile
        label={
          stats.topCity ? `${stats.topCityCount} ${stats.topCityCount === 1 ? 'place' : 'places'}` : 'Top city'
        }>
        <AppText variant="heading" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
          {stats.topCity ?? '–'}
        </AppText>
      </StatTile>
    </View>
  );
}

function StatTile({ label, children }: { label: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.tileValue}>{children}</View>
      <AppText variant="caption" color="textMuted" numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  centered: { alignSelf: 'center' },
  stats: { flexDirection: 'row', gap: spacing.sm },
  tile: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  tileValue: { minHeight: 44, justifyContent: 'center', alignItems: 'center', alignSelf: 'stretch' },
});
