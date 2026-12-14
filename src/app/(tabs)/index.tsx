import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import { restaurantKeys, useRestaurantSearch, useTopRated } from '@/api/restaurants';
import { friendKeys, useFriends } from '@/api/friends';
import { reviewKeys, useFriendReviews, useRecentReviews, type FeedReview } from '@/api/reviews';
import { AppText } from '@/components/AppText';
import { useTabBarInset } from '@/components/FloatingTabBar';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { RestaurantCard } from '@/components/RestaurantCard';
import { ReviewCard } from '@/components/ReviewCard';
import { SearchBar } from '@/components/SearchBar';
import { Section } from '@/components/Section';
import { TopBar } from '@/components/TopBar';
import { TopRatedMenu } from '@/components/TopRatedMenu';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useOpenProfile } from '@/hooks/useOpenProfile';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import type { RestaurantStats } from '@/types/models';
import { deepen } from '@/utils/color';

const openRestaurant = (r: { id: string | null }) => r.id && router.push(`/restaurant/${r.id}`);

export default function HomeScreen() {
  const { colors } = useTheme();
  const tabInset = useTabBarInset();
  const queryClient = useQueryClient();
  const [query, setQuery] = useState('');
  const debounced = useDebouncedValue(query, 300);
  const searching = debounced.trim().length > 0;
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    await Promise.all([
      queryClient.refetchQueries({ queryKey: restaurantKeys.all, type: 'active' }),
      queryClient.refetchQueries({ queryKey: reviewKeys.all, type: 'active' }),
      queryClient.refetchQueries({ queryKey: friendKeys.all, type: 'active' }),
    ]);
    setRefreshing(false);
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: tabInset }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accentText} />
        }>
        <View style={styles.top}>
          <TopBar />

          <View style={styles.searchRow}>
            <SearchBar value={query} onChangeText={setQuery} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Write a review"
              onPress={() => router.push('/review/new')}
              style={({ pressed }) => [
                styles.addButton,
                {
                  backgroundColor: colors.accent,
                  borderBottomColor: deepen(colors.accent, 0.3),
                  borderBottomWidth: pressed ? 1 : 3,
                  transform: [{ translateY: pressed ? 2 : 0 }],
                },
              ]}>
              <Ionicons name="add" size={22} color={colors.onAccent} />
            </Pressable>
          </View>
        </View>

        {searching ? <SearchResults query={debounced} /> : <Discover />}
      </ScrollView>
    </SafeAreaView>
  );
}

/** What Home shows when the search box is empty. */
function Discover() {
  const { colors } = useTheme();
  const top = useTopRated(6);
  const recent = useRecentReviews(10);
  const friendReviews = useFriendReviews(10);
  const friends = useFriends();
  const hasFriends = (friends.data?.length ?? 0) > 0;

  return (
    <>
      <Section
        title="Top rated"
        action={
          top.data?.length
            ? {
                label: 'See all',
                accessibilityLabel: 'See all restaurants',
                onPress: () => router.navigate('/restaurants'),
              }
            : undefined
        }>
        {top.isLoading ? (
          <ActivityIndicator color={colors.accentText} />
        ) : top.error ? (
          <LoadError onRetry={() => top.refetch()} />
        ) : !top.data?.length ? (
          <EmptyState
            icon="restaurant-outline"
            title="No reviews yet"
            message="Tap + to review the first place you've eaten at."
          />
        ) : (
          <TopRatedMenu restaurants={top.data} onPress={openRestaurant} />
        )}
      </Section>

      <Section title="Recently reviewed">
        {recent.isLoading ? (
          <ActivityIndicator color={colors.accentText} />
        ) : recent.error ? (
          <LoadError onRetry={() => recent.refetch()} />
        ) : !recent.data?.length ? (
          <EmptyState icon="time-outline" title="Nothing here yet" />
        ) : (
          <ReviewRow reviews={recent.data} />
        )}
      </Section>

      {/* The same hairline the Top rated menu uses, to set friends apart from everyone. */}
      <View style={[styles.divider, { backgroundColor: colors.border }]} accessible={false} />

      <Section
        title="From your friends"
        action={
          hasFriends
            ? {
                label: 'Friends',
                accessibilityLabel: 'Open Friends',
                onPress: () => router.navigate('/friends'),
              }
            : undefined
        }>
        {friendReviews.isLoading || friends.isLoading ? (
          <ActivityIndicator color={colors.accentText} />
        ) : friendReviews.error ? (
          <LoadError onRetry={() => friendReviews.refetch()} />
        ) : !hasFriends ? (
          <EmptyState
            icon="people-outline"
            title="See what your friends think"
            message="Add friends to see their latest reviews here."
            action={
              <Button
                label="Find friends"
                icon="person-add-outline"
                onPress={() => router.push('/add-friend')}
              />
            }
          />
        ) : !friendReviews.data?.length ? (
          <EmptyState
            icon="chatbubble-ellipses-outline"
            title="Your friends haven’t posted any reviews yet"
          />
        ) : (
          <ReviewRow reviews={friendReviews.data} />
        )}
      </Section>
    </>
  );
}

/** Reviews as compact cards in a row that scrolls sideways, edge to edge. */
function ReviewRow({ reviews }: { reviews: FeedReview[] }) {
  const { session } = useAuth();
  const openProfile = useOpenProfile();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.bleed}
      contentContainerStyle={styles.posters}>
      {reviews.map((r) => (
        <ReviewCard
          key={r.id}
          compact
          review={r}
          author={r.author}
          restaurantName={r.restaurant?.name ?? 'A restaurant'}
          city={r.restaurant?.city}
          isMine={r.user_id === session?.user.id}
          onPress={() => openRestaurant({ id: r.restaurant_id })}
          onAuthorPress={() => openProfile(r.user_id)}
        />
      ))}
    </ScrollView>
  );
}

/** Reviewed restaurants matching the search box. */
function SearchResults({ query }: { query: string }) {
  const { colors } = useTheme();
  const search = useRestaurantSearch(query);
  const results: RestaurantStats[] = search.data ?? [];
  const trimmed = query.trim();

  if (search.isLoading) return <ActivityIndicator color={colors.accentText} />;
  if (search.error) return <LoadError onRetry={() => search.refetch()} />;

  if (results.length === 0) {
    return (
      <EmptyState
        icon="search-outline"
        title={`No reviews for “${trimmed}” yet`}
        message="Be the first to review it."
        action={
          <Button
            label="Review it"
            icon="add"
            onPress={() => router.push({ pathname: '/review/new', params: { q: trimmed } })}
          />
        }
      />
    );
  }

  return (
    <View style={styles.list}>
      <AppText variant="caption" color="textMuted">
        {results.length === 25
          ? 'Top 25 matches'
          : `${results.length} ${results.length === 1 ? 'match' : 'matches'}`}
      </AppText>
      {results.map((r, i) => (
        <RestaurantCard key={r.id ?? i} restaurant={r} onPress={() => openRestaurant(r)} />
      ))}
    </View>
  );
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <EmptyState
      icon="cloud-offline-outline"
      title="Couldn’t load this"
      message="Check your connection and try again."
      action={<Button label="Try again" variant="secondary" onPress={onRetry} />}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.xl, paddingBottom: spacing.xxl },
  top: { gap: spacing.md },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  addButton: {
    width: 42,
    height: 42,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bleed: { marginHorizontal: -spacing.lg },
  divider: { height: StyleSheet.hairlineWidth },
  posters: { paddingHorizontal: spacing.lg, gap: spacing.md },
  list: { gap: spacing.md },
});
