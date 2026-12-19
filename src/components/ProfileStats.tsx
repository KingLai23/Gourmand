import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { SnowCaps } from '@/components/Christmas';
import { DashedLine } from '@/components/DashedLine';
import { RatingBadge } from '@/components/RatingBadge';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import type { ProfileStats as Stats } from '@/utils/profileStats';

/**
 * Review count, average overall score and most-reviewed city, on one card cut like a ticket:
 * dashed tear lines between the columns and a notch on each side.
 */
export function ProfileStats({ stats, loading }: { stats: Stats; loading?: boolean }) {
  const { colors } = useTheme();
  const notch = { backgroundColor: colors.background, borderColor: colors.border };
  return (
    // The ticket clips its notches, so its Christmas snow sits beside it, in a wrapper its size.
    <View>
      <View style={[styles.ticket, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Column label={stats.reviewCount === 1 ? 'Review' : 'Reviews'}>
          <AppText style={styles.count}>{loading ? '–' : stats.reviewCount}</AppText>
        </Column>
        <DashedLine vertical />
        <Column label="Avg score">
          {stats.averageOverall === null ? (
            <AppText style={[styles.count, { color: colors.textMuted }]}>–</AppText>
          ) : (
            <RatingBadge value={stats.averageOverall} size="md" style={styles.centered} />
          )}
        </Column>
        <DashedLine vertical />
        <Column label={stats.topCity ? `Home turf · ${stats.topCityCount}` : 'Home turf'}>
          <AppText style={styles.city} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
            {stats.topCity ?? '–'}
          </AppText>
        </Column>
        <View style={[styles.notch, styles.notchLeft, notch]} />
        <View style={[styles.notch, styles.notchRight, notch]} />
      </View>
      <SnowCaps size={0.95} right rightSize={0.75} />
    </View>
  );
}

function Column({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.column}>
      <View style={styles.value}>{children}</View>
      <AppText variant="overline" color="textMuted" numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

const NOTCH = 18;

const styles = StyleSheet.create({
  ticket: {
    flexDirection: 'row',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  column: { flex: 1, alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.xs },
  value: { minHeight: 34, justifyContent: 'center', alignItems: 'center', alignSelf: 'stretch' },
  centered: { alignSelf: 'center' },
  count: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 30, fontVariant: ['tabular-nums'] },
  city: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 21 },
  notch: {
    position: 'absolute',
    top: '50%',
    width: NOTCH,
    height: NOTCH,
    marginTop: -NOTCH / 2,
    borderRadius: NOTCH / 2,
    borderWidth: 1,
  },
  notchLeft: { left: -NOTCH / 2 },
  notchRight: { right: -NOTCH / 2 },
});
