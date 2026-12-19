import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import type { ReviewAuthor } from '@/api/reviews';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { ChristmasFriend, SnowCaps } from '@/components/Christmas';
import { RatingBadge } from '@/components/RatingBadge';
import { ReviewPhoto } from '@/components/ReviewPhoto';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import type { RestaurantStats } from '@/types/models';
import { formatDistance } from '@/utils/geo';
import { monogram } from '@/utils/monogram';
import { formatRating, ratingLabel } from '@/utils/rating';
import { reviewersLine, reviewersSpoken } from '@/utils/reviewers';

type Props = {
  restaurant: RestaurantStats;
  onPress: () => void;
  /** On rows: show this category's average instead of the overall (when sorting by it). */
  metric?: { column: 'avg_food' | 'avg_service' | 'avg_atmosphere'; label: string } | null;
  /** The place's position when the list is a chart (score sorts). */
  rank?: number | null;
  /** Metres from the chosen point ("Nearest"). */
  distance?: number | null;
  /** Whether you've reviewed it, and which of the people you follow have. */
  people?: { mine: boolean; following: ReviewAuthor[] } | null;
  /** On your watchlist: a bookmark on the photo, as on map pins. */
  watched?: boolean;
};

const THUMB = 56;
const AVATAR = 18;
const MAX_AVATARS = 3;

function reviewsLabel(n: number | null) {
  const count = n ?? 0;
  return `${count} ${count === 1 ? 'review' : 'reviews'}`;
}

/** A reviewed restaurant: its place in the chart, cover, who's been, and the score as a sticker. */
export function RestaurantCard({ restaurant: r, onPress, metric, rank, distance, people, watched }: Props) {
  const { colors } = useTheme();
  const [photoFailed, setPhotoFailed] = useState(false);
  // Cover = first photo of the restaurant's newest review that has photos.
  const cover = r.cover_photo_path;
  const showPhoto = !!cover && !photoFailed;
  const name = r.name ?? 'Unnamed place';
  const score = metric ? r[metric.column] : r.avg_overall;
  const place = r.city ?? r.address;
  const away = distance != null ? formatDistance(distance) : null;
  const followingNames = people?.following.map((f) => f.username) ?? [];
  const peopleText = reviewersLine(!!people?.mine, followingNames);

  // The row is one button, which hides its parts from screen readers, so it says everything itself.
  const spoken = [
    rank != null ? `Number ${rank}` : null,
    [name, place].filter(Boolean).join(', '),
    score != null
      ? `${metric ? `${metric.label} ` : ''}rated ${formatRating(score)} out of 10, ${ratingLabel(score)}`
      : 'No rating',
    away ? `${away} away` : null,
    reviewsLabel(r.review_count),
    reviewersSpoken(!!people?.mine, followingNames),
    watched ? 'On your watchlist' : null,
  ]
    .filter(Boolean)
    .join('. ');

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={spoken}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: pressed ? colors.surfaceRaised : colors.surface,
          borderColor: colors.border,
        },
      ]}>
      {rank != null && (
        <AppText style={[styles.rank, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
          {rank}
        </AppText>
      )}

      <View>
        <View style={[styles.thumb, { backgroundColor: colors.surfaceRaised }]}>
          <AppText style={[styles.monogram, { color: colors.accentText }]}>{monogram(name)}</AppText>
          {showPhoto && (
            <ReviewPhoto path={cover ?? undefined} small style={styles.fill} onError={() => setPhotoFailed(true)} />
          )}
        </View>
        {watched && (
          <View style={[styles.watch, { backgroundColor: colors.accent, borderColor: colors.surface }]}>
            <Ionicons name="bookmark" size={10} color={colors.onAccent} />
          </View>
        )}
      </View>

      <View style={styles.body}>
        <AppText variant="subheading" numberOfLines={1}>
          {name}
        </AppText>
        <AppText variant="caption" color="textSecondary" numberOfLines={1}>
          {[away, place, reviewsLabel(r.review_count)].filter(Boolean).join(' · ')}
        </AppText>
        {peopleText && (
          <View style={styles.people}>
            {people!.following.length > 0 ? (
              <View style={styles.avatars}>
                {people!.following.slice(0, MAX_AVATARS).map((f, i) => (
                  <View
                    key={f.username}
                    style={[styles.avatarRing, { borderColor: colors.surface, marginLeft: i ? -6 : 0, zIndex: MAX_AVATARS - i }]}>
                    <Avatar uri={f.avatar_url} choice={f.avatar_choice} name={f.username} size={AVATAR} />
                  </View>
                ))}
              </View>
            ) : (
              <Ionicons name="checkmark-circle" size={15} color={colors.accentText} />
            )}
            <AppText variant="caption" color="textSecondary" numberOfLines={1} style={styles.peopleText}>
              {peopleText}
            </AppText>
          </View>
        )}
      </View>

      <View style={styles.score}>
        <RatingBadge value={score} size="md" />
        {metric && (
          <AppText variant="caption" color="textMuted">
            {metric.label}
          </AppText>
        )}
      </View>
      <SnowCaps id={r.id} />
      <ChristmasFriend id={r.id} right={16} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingLeft: spacing.md,
    paddingRight: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  // Wide enough for "100" at the heading size, so names line up down a chart.
  rank: {
    width: 30,
    textAlign: 'center',
    fontFamily: fonts.bold,
    fontSize: 19,
    lineHeight: 25,
    fontVariant: ['tabular-nums'],
  },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: radius.md,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  monogram: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 25 },
  // Half poking out of the photo's corner, like the watchlist badge on map pins.
  watch: {
    position: 'absolute',
    top: -5,
    right: -5,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, gap: 2 },
  people: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 },
  avatars: { flexDirection: 'row' },
  avatarRing: { borderWidth: 1.5, borderRadius: AVATAR },
  peopleText: { flexShrink: 1 },
  score: { alignItems: 'center', gap: 4 },
});
