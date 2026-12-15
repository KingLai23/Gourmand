import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { ReviewPhoto } from '@/components/ReviewPhoto';
import { RatingBadge } from '@/components/RatingBadge';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import type { RestaurantStats } from '@/types/models';
import { monogram } from '@/utils/monogram';

type Props = {
  restaurant: RestaurantStats;
  onPress: () => void;
  /** On rows: show this category's average instead of the overall (when sorting by it). */
  metric?: { column: 'avg_food' | 'avg_service' | 'avg_atmosphere'; label: string } | null;
};

function reviewsLabel(n: number | null) {
  const count = n ?? 0;
  return `${count} ${count === 1 ? 'review' : 'reviews'}`;
}

/** A reviewed restaurant with its average overall rating. */
export function RestaurantCard({ restaurant: r, onPress, metric }: Props) {
  const { colors } = useTheme();
  const [photoFailed, setPhotoFailed] = useState(false);
  // Cover = first photo of the restaurant's newest review that has photos.
  const cover = r.cover_photo_path;
  const showPhoto = !!cover && !photoFailed;
  const name = r.name ?? 'Unnamed place';
  const a11y = `${name}${r.city ? `, ${r.city}` : ''}. ${reviewsLabel(r.review_count)}`;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: pressed ? colors.surfaceRaised : colors.surface,
          borderColor: colors.border,
        },
      ]}>
      <View style={[styles.thumb, { backgroundColor: colors.surfaceRaised }]}>
        <AppText style={[styles.monogram, { color: colors.accentText }]}>
          {monogram(name)}
        </AppText>
        {showPhoto && (
          <ReviewPhoto path={cover ?? undefined} small style={styles.fill} onError={() => setPhotoFailed(true)} />
        )}
      </View>
      <View style={styles.flex}>
        <AppText variant="subheading" numberOfLines={1}>
          {name}
        </AppText>
        <AppText variant="caption" color="textSecondary" numberOfLines={1}>
          {[r.city ?? r.address, reviewsLabel(r.review_count)].filter(Boolean).join(' · ')}
        </AppText>
      </View>
      {metric ? (
        <View style={styles.metric}>
          <RatingBadge value={r[metric.column]} size="sm" />
          <AppText variant="caption" color="textMuted">
            {metric.label}
          </AppText>
        </View>
      ) : (
        <RatingBadge value={r.avg_overall} size="sm" />
      )}
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}


const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monogram: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 21 },
  metric: { alignItems: 'center', gap: 2 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
});
