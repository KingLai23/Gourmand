import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { ChristmasFriend, SnowCaps } from '@/components/Christmas';
import { PhotoCover } from '@/components/PhotoCover';
import { PhotoStrip } from '@/components/PhotoStrip';
import { RatingBadge } from '@/components/RatingBadge';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import type { Review } from '@/types/models';
import { formatVisitDate } from '@/utils/date';
import { formatRating, ratingColor } from '@/utils/rating';

/** Width of a compact card in Home's sideways rows. */
export const COMPACT_REVIEW_WIDTH = 290;

type Props = {
  review: Review;
  /** Who wrote it. Leave out on screens where it's always the same person. */
  author?: { username: string; avatar_url: string | null; avatar_choice?: string | null } | null;
  /**
   * Show the restaurant's name as the heading. With `author` too (Home's feeds), the author's
   * name moves under it; without (profiles), only the restaurant shows.
   */
  restaurantName?: string;
  /** The restaurant's city, shown with a pin beside the visit date. */
  city?: string | null;
  isMine?: boolean;
  onPress?: () => void;
  /** Open the author's profile when their picture or name is tapped. */
  onAuthorPress?: () => void;
  /**
   * A fixed-width preview for sideways rows: a photo banner (the restaurant's monogram when the
   * review has no photo, so every card lines up) with the overall score on its corner, then the
   * name alone, the author, place and date, and the category scores. It leaves out the text.
   */
  compact?: boolean;
  /** Christmas snow on the card's corner and now and then a friend on top (reviews on profiles). */
  snowy?: boolean;
};

/** One review: where (or who), when, the scores and the text. */
export function ReviewCard({
  review,
  author,
  restaurantName,
  city,
  isMine,
  onPress,
  onAuthorPress,
  compact,
  snowy,
}: Props) {
  const { colors } = useTheme();
  const heading = restaurantName ?? author?.username ?? 'Someone';
  // On a restaurant page the heading is the author's name, so it opens their profile too.
  const headingIsAuthor = !restaurantName && !!author;
  const authorLink = onAuthorPress && author ? `View ${author.username}’s profile` : undefined;
  const showAuthorLine = !!restaurantName && !!author;

  const bars = (
    <View style={styles.bars}>
      <ScoreBar label="Food" value={review.food} />
      <ScoreBar label="Service" value={review.service} />
      <ScoreBar label="Atmosphere" value={review.atmosphere} />
      <ScoreBar label="Value" value={review.value} />
    </View>
  );

  const authorLine = showAuthorLine && (
    <Pressable
      onPress={onAuthorPress}
      disabled={!onAuthorPress}
      hitSlop={6}
      accessibilityRole={authorLink ? 'link' : undefined}
      accessibilityLabel={authorLink}
      style={styles.authorRow}>
      <Avatar uri={author.avatar_url} choice={author.avatar_choice} name={author.username} size={20} />
      <AppText variant="caption" color="textSecondary" numberOfLines={1} style={styles.shrink}>
        {author.username}
      </AppText>
    </Pressable>
  );

  const metaLine = (
    <View style={styles.metaRow}>
      {city ? <Ionicons name="location" size={13} color={colors.textMuted} /> : null}
      <AppText variant="caption" color="textMuted" numberOfLines={1} style={styles.shrink}>
        {city ? `${city} · ` : ''}Visited {formatVisitDate(review.visited_on)}
      </AppText>
    </View>
  );

  const cardProps = {
    onPress,
    disabled: !onPress,
    accessibilityRole: onPress ? ('button' as const) : undefined,
    accessibilityHint: onPress ? (isMine && !restaurantName ? 'Edit your review' : 'Open') : undefined,
    style: ({ pressed }: { pressed: boolean }) => [
      styles.card,
      compact && styles.compact,
      {
        backgroundColor: pressed ? colors.surfaceRaised : colors.surface,
        // Your own reviews are outlined in the accent.
        borderColor: isMine ? colors.accentText : colors.border,
      },
    ],
  };

  // The preview in Home's rows: the photo with the overall score on its corner, like the Top 10's
  // cards, then the name alone, who and where, and the category scores. No text.
  if (compact) {
    return (
      <Pressable {...cardProps}>
        <View style={styles.banner}>
          <PhotoCover
            key={review.photo_paths[0] ?? 'none'}
            path={review.photo_paths[0]}
            name={heading}
            letterSize={36}
            style={styles.bannerPhoto}
            small
            accessibilityLabel={`Photo from this review of ${heading}`}
          />
          <RatingBadge value={review.overall} size="ml" style={styles.bannerBadge} />
        </View>
        {/* Name, who and where read as one block, apart from the photo and the scores. */}
        <View style={styles.details}>
          <AppText variant="subheading" numberOfLines={1} accessibilityRole="header">
            {heading}
          </AppText>
          {authorLine}
          {metaLine}
        </View>
        {bars}
        <SnowCaps id={review.id} size={0.9} right={false} />
        {/* Stands on the top edge, left of the score on the photo's corner. */}
        <ChristmasFriend id={review.id} right={64} />
      </Pressable>
    );
  }

  return (
    <Pressable {...cardProps}>
      <View style={styles.header}>
        {headingIsAuthor &&
          (authorLink ? (
            <Pressable onPress={onAuthorPress} hitSlop={6} accessibilityRole="link" accessibilityLabel={authorLink}>
              <Avatar uri={author.avatar_url} choice={author.avatar_choice} name={author.username} size={40} />
            </Pressable>
          ) : (
            <Avatar uri={author.avatar_url} choice={author.avatar_choice} name={author.username} size={40} />
          ))}
        <View style={styles.flex}>
          <View style={styles.nameRow}>
            <AppText
              variant="subheading"
              numberOfLines={2}
              style={styles.shrink}
              onPress={headingIsAuthor ? onAuthorPress : undefined}
              accessibilityRole={headingIsAuthor && authorLink ? 'link' : 'header'}>
              {heading}
            </AppText>
            {isMine && (
              <View style={[styles.youPill, { backgroundColor: colors.accent }]}>
                <AppText style={[styles.youText, { color: colors.onAccent }]}>You</AppText>
              </View>
            )}
            {/* On a restaurant page, tapping your own review edits it. */}
            {isMine && onPress && !restaurantName && (
              <Ionicons name="create-outline" size={18} color={colors.textMuted} />
            )}
          </View>

          {authorLine}
          {metaLine}
        </View>
        <RatingBadge value={review.overall} size="md" showLabel style={styles.badge} />
      </View>

      {bars}

      {review.body && <AppText style={styles.body}>{review.body}</AppText>}

      <PhotoStrip paths={review.photo_paths} caption={heading} size={88} tilted />
      {snowy && (
        <>
          <SnowCaps id={review.id} size={0.9} right={false} />
          {/* Stands on the top edge, left of the score in the header. */}
          <ChristmasFriend id={review.id} right={64} />
        </>
      )}
    </Pressable>
  );
}

/**
 * One category score: label and number over a short bar in the score's band color. A dash over an
 * empty bar when it wasn't rated (Value, on reviews from before it was added).
 */
function ScoreBar({ label, value }: { label: string; value: number | null }) {
  const { colors } = useTheme();
  return (
    <View
      style={styles.bar}
      accessible
      accessibilityLabel={value == null ? `${label} not rated` : `${label} ${formatRating(value)} out of 10`}>
      <View style={styles.barLabels}>
        <AppText style={[styles.barLabel, { color: colors.textSecondary }]} numberOfLines={1}>
          {label}
        </AppText>
        <AppText style={[styles.barValue, { color: colors.text }]}>{formatRating(value)}</AppText>
      </View>
      <View style={[styles.track, { backgroundColor: colors.surfaceRaised }]}>
        {value != null && (
          <View style={[styles.fill, { width: `${value * 10}%`, backgroundColor: ratingColor(value) }]} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm + 2,
    padding: spacing.md + 2,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  // Doesn't clip, so Christmas snow can sit on its corner; the banner rounds its own top instead.
  compact: { width: COMPACT_REVIEW_WIDTH },
  // Bleeds to the card's edges at the top, inside its border.
  banner: {
    marginTop: -(spacing.md + 2),
    marginHorizontal: -(spacing.md + 2),
    borderTopLeftRadius: radius.lg - 1,
    borderTopRightRadius: radius.lg - 1,
    overflow: 'hidden',
  },
  bannerPhoto: { width: '100%', height: 120 },
  bannerBadge: { position: 'absolute', right: spacing.sm + 2, top: spacing.sm + 2 },
  details: { gap: 3 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  flex: { flex: 1, gap: 3 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  shrink: { flexShrink: 1 },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  badge: { marginTop: 2 },
  youPill: { paddingHorizontal: 7, paddingVertical: 1, borderRadius: radius.pill },
  youText: { fontFamily: fonts.semibold, fontSize: 11, lineHeight: 15 },
  // Two by two: four across would cut "Atmosphere" short.
  bars: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.lg, rowGap: spacing.sm + 2 },
  bar: { flexGrow: 1, flexBasis: '40%', gap: 5 },
  barLabels: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 4 },
  barLabel: { flexShrink: 1, fontFamily: fonts.medium, fontSize: 12, lineHeight: 16 },
  barValue: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 16, fontVariant: ['tabular-nums'] },
  track: { height: 5, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
  body: { lineHeight: 22 },
});
