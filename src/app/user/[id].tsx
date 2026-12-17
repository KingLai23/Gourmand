import { useQueryClient } from '@tanstack/react-query';
import { Redirect, Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { friendKeys, useAddFriend, useFriends, useIsFriend, useRemoveFriend } from '@/api/friends';
import { profileKeys, useProfile } from '@/api/profiles';
import { reviewKeys, useUserReviews } from '@/api/reviews';
import { watchlistKeys } from '@/api/watchlist';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { LoadError } from '@/components/LoadError';
import { ProfileHeader } from '@/components/ProfileHeader';
import { ProfileStats } from '@/components/ProfileStats';
import { ReviewCard } from '@/components/ReviewCard';
import { ReviewFilterControls } from '@/components/ReviewFilterControls';
import { ReviewListSkeleton } from '@/components/Skeleton';
import { FriendWatchlist } from '@/components/WatchlistShelf';
import { useDialog } from '@/hooks/useDialog';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import { profileStats, searchMyReviews } from '@/utils/profileStats';
import {
  DEFAULT_REVIEW_FILTERS,
  applyReviewFilters,
  REVIEW_FILTERS_FROM,
  isFiltering,
  type RestaurantReviewFilters,
} from '@/utils/reviewFilters';

/**
 * Someone else's profile: who they are, their stats, their watchlist if you've added each other,
 * their reviews, and adding them as a friend.
 */
export default function UserProfileScreen() {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  const profile = useProfile(id, { placeholderFromCache: true });
  const reviews = useUserReviews(id);
  const [filters, setFilters] = useState<RestaurantReviewFilters>(DEFAULT_REVIEW_FILTERS);
  const [refreshing, setRefreshing] = useState(false);
  // Their name moves into the top bar once the header has scrolled under it.
  const [headerEnd, setHeaderEnd] = useState<number | null>(null);
  const [showTitle, setShowTitle] = useState(false);

  // Your own profile lives in the You tab.
  if (id === session?.user.id) return <Redirect href="/profile" />;

  const refresh = async () => {
    setRefreshing(true);
    await Promise.all([
      queryClient.refetchQueries({ queryKey: profileKeys.me(id), type: 'active' }),
      queryClient.refetchQueries({ queryKey: [...reviewKeys.all, 'user', id], type: 'active' }),
      queryClient.refetchQueries({ queryKey: friendKeys.all, type: 'active' }),
      queryClient.refetchQueries({ queryKey: watchlistKeys.list(id), type: 'active' }),
    ]);
    setRefreshing(false);
  };

  // Shown at once from the friends list, a search or a review card when it's there; otherwise the
  // header is a grey stand-in until the profile arrives.
  const person = profile.data ?? undefined;
  if (!person && !profile.isPending) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        {profile.isError ? (
          // Usually no connection: say so, rather than claim they don't exist.
          <LoadError
            title="Couldn’t load this profile"
            onRetry={() => profile.refetch()}
            secondary={{ label: 'Go back', onPress: () => router.back() }}
          />
        ) : (
          <EmptyState
            icon="person-outline"
            title="Couldn’t find this person"
            action={<Button label="Go back" variant="secondary" onPress={() => router.back()} />}
          />
        )}
      </View>
    );
  }

  const all = reviews.data ?? [];
  const stats = profileStats(all);
  // Search covers the restaurant's name and city and the review text; then the chips and the sort.
  const shown = applyReviewFilters(searchMyReviews(all, filters.query), filters);

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      onScroll={(e) => {
        const past = headerEnd != null && e.nativeEvent.contentOffset.y > headerEnd;
        if (past !== showTitle) setShowTitle(past);
      }}
      scrollEventThrottle={16}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accentText} />
      }>
      <Stack.Screen options={{ title: showTitle && person ? person.username : '' }} />
      <View onLayout={(e) => setHeaderEnd(e.nativeEvent.layout.y + e.nativeEvent.layout.height)}>
        <ProfileHeader
          person={person}
          // Until the full profile arrives the date is unknown (a cached stand-in has none).
          joined={profile.isPlaceholderData ? '' : person?.created_at}
          action={person ? <FriendButton userId={person.id} username={person.username} /> : undefined}
        />
      </View>

      <ProfileStats stats={stats} loading={reviews.isLoading} />

      {/* Only mutual friends' lists come back; otherwise this shows nothing, or why. */}
      {person && <FriendWatchlist userId={person.id} username={person.username} />}

      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">
          Reviews
        </AppText>

        {all.length >= REVIEW_FILTERS_FROM && (
          <ReviewFilterControls
            filters={filters}
            onChange={(patch) => setFilters((f) => ({ ...f, ...patch }))}
            placeholder={person ? `Search ${person.username}’s reviews` : 'Search reviews'}
            shownCount={shown.length}
            totalCount={all.length}
          />
        )}

        {reviews.isLoading ? (
          <ReviewListSkeleton />
        ) : reviews.error ? (
          <LoadError title="Couldn’t load their reviews" onRetry={() => reviews.refetch()} />
        ) : all.length === 0 ? (
          <EmptyState
            icon="create-outline"
            title="No reviews yet"
            message={person ? `When ${person.username} reviews a place, it shows up here.` : undefined}
          />
        ) : shown.length === 0 && isFiltering(filters) ? (
          <EmptyState
            icon="funnel-outline"
            title="No reviews match"
            message="Try fewer filters, a restaurant name, a city or a word from a review."
            action={
              <Button
                label="Clear filters"
                variant="secondary"
                onPress={() => setFilters((f) => ({ ...DEFAULT_REVIEW_FILTERS, sort: f.sort }))}
              />
            }
          />
        ) : (
          <>
            {shown.map((r) => (
              <ReviewCard
                key={r.id}
                review={r}
                restaurantName={r.restaurant?.name ?? 'A restaurant'}
                city={r.restaurant?.city}
                onPress={() => router.push(`/restaurant/${r.restaurant_id}`)}
              />
            ))}
          </>
        )}
      </View>
    </ScrollView>
  );
}

/** "Add friend", or "Friends" (tap to remove, after a confirm). */
function FriendButton({ userId, username }: { userId: string; username: string }) {
  const friends = useFriends(); // the same cached query useIsFriend reads
  const isFriend = useIsFriend(userId);
  const add = useAddFriend();
  const remove = useRemoveFriend();
  const [dialog, showDialog] = useDialog();

  const onError = (e: Error) => showDialog({ title: 'Something went wrong', message: e.message });

  // Without the friends list we can't tell which button to show. Offer a retry rather than
  // spinning forever, or an "Add friend" that may fail because they're already a friend.
  if (isFriend === undefined && friends.isError) {
    return (
      <Button
        label="Try again"
        icon="refresh"
        variant="secondary"
        compact
        loading={friends.isFetching}
        onPress={() => friends.refetch()}
      />
    );
  }

  if (isFriend) {
    return (
      <>
        <Button
          label="Friends"
          icon="checkmark"
          variant="secondary"
          compact
          loading={remove.isPending}
          onPress={() =>
            showDialog({
              title: `Remove ${username} from your friends?`,
              message: 'Their reviews will no longer show on Home.',
              cancelLabel: 'Cancel',
              confirmLabel: 'Remove',
              destructive: true,
              onConfirm: () => remove.mutate(userId, { onError }),
            })
          }
        />
        {dialog}
      </>
    );
  }
  return (
    <>
      <Button
        label="Add friend"
        icon="person-add-outline"
        compact
        loading={add.isPending || isFriend === undefined}
        onPress={() => add.mutate(userId, { onError })}
      />
      {dialog}
    </>
  );
}


const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16 },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
  section: { gap: spacing.md, marginTop: spacing.sm },
});
