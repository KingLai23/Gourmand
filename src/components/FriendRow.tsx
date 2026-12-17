import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { RatingBadge } from '@/components/RatingBadge';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing, radius } from '@/theme/tokens';
import { formatAgo } from '@/utils/date';
import type { FriendActivity } from '@/utils/friendActivity';
import { formatRating, ratingLabel } from '@/utils/rating';

type Props = {
  username: string;
  avatarUrl: string | null;
  avatarChoice?: string | null;
  /** Undefined while it loads (the row keeps its height); null-latest when they haven't reviewed. */
  activity: FriendActivity | undefined;
  onPress: () => void;
  /** Hold: open or remove, like a watchlist place. */
  onLongPress: () => void;
};

const reviewsLabel = (n: number) => `${n} ${n === 1 ? 'review' : 'reviews'}`;

/** A friend on the Friends tab: who they are and what they last ate, with the score they gave. */
export function FriendRow({ username, avatarUrl, avatarChoice, activity, onPress, onLongPress }: Props) {
  const { colors } = useTheme();
  const latest = activity?.latest;
  const when = latest ? formatAgo(latest.createdAt) : null;

  const spoken = [
    username,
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
        <AppText variant="subheading" numberOfLines={1}>
          {username}
        </AppText>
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
  latest: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  place: { flexShrink: 1 },
});
