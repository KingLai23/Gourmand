import { useQueryClient } from '@tanstack/react-query';
import { Redirect, Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { followKeys, useConnections, useFollow, useFollowCounts, useRelationship, useUnfollow } from '@/api/follows';
import { profileKeys, useProfile } from '@/api/profiles';
import { reviewKeys, useUserReviews } from '@/api/reviews';
import { watchlistKeys } from '@/api/watchlist';
import { ActionSheet } from '@/components/ActionSheet';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { RequestActions } from '@/components/FollowActions';
import { LoadError } from '@/components/LoadError';
import { ProfileHeader, ProfileTag } from '@/components/ProfileHeader';
import { ProfileStats } from '@/components/ProfileStats';
import { ReviewCard } from '@/components/ReviewCard';
import { ReviewFilterControls } from '@/components/ReviewFilterControls';
import { ScrollFade, useScrollFade } from '@/components/ScrollFade';
import { ReviewListSkeleton } from '@/components/Skeleton';
import { PersonWatchlist } from '@/components/WatchlistShelf';
import { useDialog } from '@/hooks/useDialog';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import { profileStats, searchMyReviews } from '@/utils/profileStats';
import {
  DEFAULT_REVIEW_FILTERS,
  applyReviewFilters,
  REVIEW_FILTERS_FROM,
  isFiltering,
  type RestaurantReviewFilters,
} from '@/utils/reviewFilters';

/**
 * Someone else's profile: who they are, their stats, their watchlist if you follow each other,
 * their reviews, and following them (or answering their request to follow you).
 */
export default function UserProfileScreen() {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  const profile = useProfile(id, { placeholderFromCache: true });
  const reviews = useUserReviews(id);
  const followCounts = useFollowCounts(id);
  const [filters, setFilters] = useState<RestaurantReviewFilters>(DEFAULT_REVIEW_FILTERS);
  const [refreshing, setRefreshing] = useState(false);
  // Their name moves into the top bar once the header has scrolled under it.
  const [headerEnd, setHeaderEnd] = useState<number | null>(null);
  // Content fades out under the header as you scroll, as on the tabs.
  const fade = useScrollFade();
  const [showTitle, setShowTitle] = useState(false);

  // Your own profile lives in the You tab.
  if (id === session?.user.id) return <Redirect href="/profile" />;

  const refresh = async () => {
    setRefreshing(true);
    await Promise.all([
      queryClient.refetchQueries({ queryKey: profileKeys.me(id), type: 'active' }),
      queryClient.refetchQueries({ queryKey: [...reviewKeys.all, 'user', id], type: 'active' }),
      queryClient.refetchQueries({ queryKey: followKeys.all, type: 'active' }),
      queryClient.refetchQueries({ queryKey: watchlistKeys.list(id), type: 'active' }),
    ]);
    setRefreshing(false);
  };

  // Shown at once from the follows, a search or a review card when it's there; otherwise the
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
    <View style={[styles.fill, { backgroundColor: colors.background }]}>
      <ScrollFade scrollY={fade.scrollY}>
        <ScrollView
          style={{ backgroundColor: colors.background }}
          contentContainerStyle={styles.content}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onScroll={(e) => {
            fade.onScroll(e);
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
              // Without an account (2026-12-18): only who they are and their reviews. No follow button,
              // follow counts or relationship, as follows are for signed-in people.
              tags={person && session ? <RelationshipTag userId={person.id} /> : undefined}
              // Their lists are private, so the counts aren't links.
              follows={session ? { counts: followCounts } : undefined}
              action={person && session ? <FollowButton userId={person.id} username={person.username} /> : undefined}
            />
          </View>

          {person && session && <RequestBanner userId={person.id} username={person.username} />}

          <ProfileStats stats={stats} loading={reviews.isLoading} />

          {/* Only shown when you follow each other; otherwise nothing, or why. */}
          {person && session && <PersonWatchlist userId={person.id} username={person.username} />}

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
                    snowy
                  />
                ))}
              </>
            )}
          </View>
        </ScrollView>
      </ScrollFade>
    </View>
  );
}

/**
 * Whether they follow you, beside "Regular since": a fact about the two of you, so it sits with the
 * other facts rather than hanging off the button. Following each other is named outright, because
 * it's what shows you each other's watchlists.
 */
function RelationshipTag({ userId }: { userId: string }) {
  const rel = useRelationship(userId);
  if (rel?.incoming !== 'accepted') return null;
  return rel.outgoing === 'accepted' ? (
    <ProfileTag icon="swap-horizontal" label="You follow each other" accent />
  ) : (
    <ProfileTag icon="people-outline" label="Follows you" accent />
  );
}

/**
 * "Follow" (or "Follow back"), then "Requested" until they accept, then "Following". The last two
 * carry a chevron and open a sheet to take the request back or unfollow, so a tap never undoes a
 * follow by itself, and the button says it does more than show a state.
 */
/**
 * One width for every state of the follow button (Follow, the spinner, Requested, Following, Try
 * again), wide enough for the longest, "Requested" with its chevron, so it never jumps as you tap
 * (user request 2026-12-17). Longer labels with large text still grow it.
 */
const FOLLOW_WIDTH = 148;

function FollowButton({ userId, username }: { userId: string; username: string }) {
  const connections = useConnections(); // the same cached query useRelationship reads
  const rel = useRelationship(userId);
  const follow = useFollow();
  const unfollow = useUnfollow();
  const [dialog, showDialog] = useDialog();
  const [sheetOpen, setSheetOpen] = useState(false);

  const onError = (e: Error) => showDialog({ title: 'Something went wrong', message: e.message });

  // Without the follows we can't tell which button to show. Offer a retry rather than spinning
  // forever, or a "Follow" that may already be wrong.
  if (rel === undefined && connections.isError) {
    return (
      <Button
        label="Try again"
        icon="refresh"
        variant="secondary"
        compact
        minWidth={FOLLOW_WIDTH}
        loading={connections.isFetching}
        onPress={() => connections.refetch()}
      />
    );
  }

  if (rel?.outgoing === 'accepted' || rel?.outgoing === 'pending') {
    const following = rel.outgoing === 'accepted';
    return (
      <>
        <Button
          label={following ? 'Following' : 'Requested'}
          icon={following ? 'checkmark' : 'time-outline'}
          trailingIcon="chevron-down"
          accessibilityHint={following ? 'Opens a menu to unfollow' : 'Opens a menu to take back your request'}
          variant="secondary"
          compact
        minWidth={FOLLOW_WIDTH}
          loading={unfollow.isPending}
          onPress={() => setSheetOpen(true)}
        />
        <ActionSheet
          visible={sheetOpen}
          title={following ? `You follow ${username}` : `You asked to follow ${username}`}
          message={
            following
              ? 'If you unfollow, their reviews leave your Home. To follow again, you’d ask again.'
              : 'They haven’t answered yet. If you take it back, you can ask again later.'
          }
          options={[
            following
              ? { label: 'Unfollow', icon: 'person-remove-outline', onPress: () => unfollow.mutate(userId, { onError }) }
              : { label: 'Take back request', icon: 'close-circle-outline', onPress: () => unfollow.mutate(userId, { onError }) },
          ]}
          onClose={() => setSheetOpen(false)}
        />
        {dialog}
      </>
    );
  }

  return (
    <>
      <Button
        label={rel?.incoming === 'accepted' ? 'Follow back' : 'Follow'}
        icon="person-add-outline"
        compact
        minWidth={FOLLOW_WIDTH}
        loading={follow.isPending || rel === undefined}
        onPress={() => follow.mutate(userId, { onError })}
      />
      {dialog}
    </>
  );
}

/** When they've asked to follow you: accept or decline, right on their profile. */
function RequestBanner({ userId, username }: { userId: string; username: string }) {
  const { colors } = useTheme();
  const rel = useRelationship(userId);
  if (rel?.incoming !== 'pending') return null;
  return (
    <View style={[styles.banner, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.bannerText}>
        <AppText variant="label">{username} wants to follow you</AppText>
        <AppText variant="caption" color="textSecondary">
          They’ll see your reviews on Home. If you follow each other, you see each other’s watchlist.
        </AppText>
      </View>
      <RequestActions userId={userId} username={username} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16 },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
  section: { gap: spacing.md, marginTop: spacing.sm },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  bannerText: { flex: 1, gap: 2 },
});
