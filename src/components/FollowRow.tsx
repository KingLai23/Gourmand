import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { ChristmasFriend, SnowCaps } from '@/components/Christmas';
import { RatingBadge } from '@/components/RatingBadge';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import { formatAgo } from '@/utils/date';
import type { ReviewActivity } from '@/utils/followActivity';
import { formatRating, ratingLabel } from '@/utils/rating';

type Props = {
  username: string;
  avatarUrl: string | null;
  avatarChoice?: string | null;
  /** Whether they follow you back. */
  followsYou: boolean;
  /** Undefined while it loads (the row keeps its height); null-latest when they haven't reviewed. */
  activity: ReviewActivity | undefined;
  onPress: () => void;
  /** Hold: view or unfollow, like a watchlist place. */
  onLongPress: () => void;
};

const reviewsLabel = (n: number) => `${n} ${n === 1 ? 'review' : 'reviews'}`;

/**
 * Someone you follow, on the Followers tab: who they are, whether they follow you back, and what
 * they last ate, with the score they gave.
 */
export function FollowRow({ username, avatarUrl, avatarChoice, followsYou, activity, onPress, onLongPress }: Props) {
  const { colors } = useTheme();
  const latest = activity?.latest;
  const when = latest ? formatAgo(latest.createdAt) : null;

  const spoken = [
    username,
    followsYou ? 'Follows you' : 'Doesn’t follow you back',
    latest
      ? `Latest review: ${latest.restaurantName}, rated ${formatRating(latest.score)} out of 10, ${ratingLabel(latest.score)}, ${when}`
      : activity
        ? 'No reviews yet'
        : null,
    activity && activity.count > 0 ? reviewsLabel(activity.count) : null,
  ]
    .filter(Boolean)
    .join('. ');

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={spoken}
      accessibilityHint="Opens their profile. Hold for more."
      accessibilityActions={[{ name: 'longpress', label: 'More' }]}
      onAccessibilityAction={(e) => e.nativeEvent.actionName === 'longpress' && onLongPress()}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: pressed ? colors.surfaceRaised : colors.surface, borderColor: colors.border },
      ]}>
      <Avatar uri={avatarUrl} choice={avatarChoice} name={username} size={48} />
      <View style={styles.text}>
        <View style={styles.nameLine}>
          <AppText variant="subheading" numberOfLines={1} style={styles.name}>
            {username}
          </AppText>
          {/* Follows you back: a filled tag. Not: a quiet outline, so the two read apart at a glance. */}
          <View
            style={[
              styles.tag,
              followsYou
                ? { backgroundColor: colors.surfaceRaised, borderColor: colors.surfaceRaised }
                : { borderColor: colors.border },
            ]}>
            <AppText style={[styles.tagText, { color: followsYou ? colors.accentText : colors.textMuted }]}>
              {followsYou ? 'Follows you' : 'Not following you'}
            </AppText>
          </View>
        </View>
        {latest ? (
          <>
            <View style={styles.latest}>
              <RatingBadge value={latest.score} size="sm" />
              <AppText variant="label" color="textSecondary" numberOfLines={1} style={styles.place}>
                {latest.restaurantName}
              </AppText>
            </View>
            <AppText variant="caption" color="textMuted" numberOfLines={1}>
              {when} · {reviewsLabel(activity!.count)}
            </AppText>
          </>
        ) : (
          // While activity loads, an empty line holds the row's height.
          <AppText variant="caption" color="textMuted" numberOfLines={1}>
            {activity ? 'No reviews yet' : ' '}
          </AppText>
        )}
      </View>
      <SnowCaps id={username} />
      <ChristmasFriend id={username} right={16} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  text: { flex: 1, gap: 3 },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { flexShrink: 1 },
  tag: { paddingHorizontal: 7, paddingVertical: 1, borderRadius: radius.pill, borderWidth: 1 },
  tagText: { fontFamily: fonts.semibold, fontSize: 11, lineHeight: 15 },
  latest: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  place: { flexShrink: 1 },
});
