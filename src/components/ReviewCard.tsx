import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { PhotoStrip } from '@/components/PhotoStrip';
import { RatingBadge } from '@/components/RatingBadge';
import { ReviewPhoto } from '@/components/ReviewPhoto';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import type { Review } from '@/types/models';
import { formatVisitDate } from '@/utils/date';
import { formatRating } from '@/utils/rating';

/** Width of a compact card in Home's sideways rows. */
export const COMPACT_REVIEW_WIDTH = 280;

type Props = {
  review: Review;
  /** Who wrote it. Leave out on screens where it's always the same person. */
  author?: { username: string; avatar_url: string | null } | null;
  /**
   * Show the restaurant's name as the heading. With `author` too (Home's feeds), the author's
   * name moves under it; without (profiles), only the restaurant shows.
   */
  restaurantName?: string;
  isMine?: boolean;
  onPress?: () => void;
  /** Open the author's profile when their picture or name is tapped. */
  onAuthorPress?: () => void;
  /** A fixed-width card with shorter text and smaller photos, for sideways rows. */
  compact?: boolean;
};

/** One review: who (or where), when, the four scores and the text. */
export function ReviewCard({
  review,
  author,
  restaurantName,
  isMine,
  onPress,
  onAuthorPress,
  compact,
}: Props) {
  const { colors } = useTheme();
  const [bannerFailed, setBannerFailed] = useState(false);
  const heading = restaurantName ?? author?.username ?? 'Someone';
  // Compact cards lead with the first photo, like a plate set down on the table.
  const banner = compact && !bannerFailed ? review.photo_paths[0] : undefined;
  // On a restaurant page the heading is the author's name, so it opens their profile too.
  const headingIsAuthor = !restaurantName && !!author;
  const authorLink = onAuthorPress && author ? `View ${author.username}’s profile` : undefined;

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityHint={onPress ? (isMine && !restaurantName ? 'Edit your review' : 'Open') : undefined}
      style={({ pressed }) => [
        styles.card,
        compact && styles.compact,
        {
          backgroundColor: pressed ? colors.surfaceRaised : colors.surface,
          borderColor: isMine ? colors.accentText : colors.border,
        },
      ]}>
      {banner && (
        <ReviewPhoto
          path={banner}
          style={styles.banner}
          accessibilityLabel={`Photo from this review of ${heading}`}
          onError={() => setBannerFailed(true)}
        />
      )}
      <View style={styles.header}>
        {author &&
          (authorLink ? (
            <Pressable
              onPress={onAuthorPress}
              hitSlop={6}
              accessibilityRole="link"
              accessibilityLabel={authorLink}>
              <Avatar uri={author.avatar_url} name={author.username} />
            </Pressable>
          ) : (
            <Avatar uri={author.avatar_url} name={author.username} />
          ))}
        <View style={styles.flex}>
          <View style={styles.nameRow}>
            <AppText
              variant="label"
              numberOfLines={1}
              style={styles.shrink}
              onPress={headingIsAuthor ? onAuthorPress : undefined}
              accessibilityRole={headingIsAuthor && authorLink ? 'link' : undefined}>
              {heading}
            </AppText>
            {isMine && (
              <View style={[styles.youPill, { backgroundColor: colors.accent }]}>
                <AppText variant="caption" style={{ color: colors.onAccent }}>
                  You
                </AppText>
              </View>
            )}
          </View>
          <AppText variant="caption" color="textMuted" numberOfLines={1}>
            {restaurantName && author ? (
              <>
                <AppText
                  variant="caption"
                  color="textMuted"
                  onPress={onAuthorPress}
                  accessibilityRole={authorLink ? 'link' : undefined}>
                  {author.username}
                </AppText>
                {' · '}
              </>
            ) : null}
            Visited {formatVisitDate(review.visited_on)}
          </AppText>
        </View>
        <RatingBadge value={review.overall} />
        {/* On a restaurant page, tapping your own review edits it. */}
        {isMine && onPress && !restaurantName && (
          <Ionicons name="create-outline" size={18} color={colors.textMuted} />
        )}
      </View>

      <AppText variant="caption" color="textSecondary" style={styles.scores} numberOfLines={compact ? 1 : undefined}>
        Food {formatRating(review.food)} · Service {formatRating(review.service)} · Atmosphere{' '}
        {formatRating(review.atmosphere)}
      </AppText>

      {review.body && (
        <AppText style={styles.body} numberOfLines={compact ? 4 : undefined}>
          {review.body}
        </AppText>
      )}

      {!compact && <PhotoStrip paths={review.photo_paths} caption={heading} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  compact: { width: COMPACT_REVIEW_WIDTH, overflow: 'hidden' },
  banner: {
    height: 120,
    marginTop: -spacing.md,
    marginHorizontal: -spacing.md,
    marginBottom: spacing.xs,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  shrink: { flexShrink: 1 },
  youPill: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: radius.pill },
  scores: { fontVariant: ['tabular-nums'] },
  body: { lineHeight: 22 },
});
