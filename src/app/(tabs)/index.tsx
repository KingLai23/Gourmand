import { useQueryClient } from '@tanstack/react-query';
import { router, useScrollToTop } from 'expo-router';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import { restaurantKeys, useMapRestaurants, useRestaurantSearch, useWeeklyChart } from '@/api/restaurants';
import { friendKeys, useFriends } from '@/api/friends';
import { reviewKeys, useFriendReviews, useRecentReviews, type FeedReview } from '@/api/reviews';
import { useWatchlist, useWatchlistReviews, watchlistKeys } from '@/api/watchlist';
import { AppText } from '@/components/AppText';
import { useTabBarInset } from '@/components/FloatingTabBar';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { AreaChips } from '@/components/map/AreaChips';
import { MapToggleButton } from '@/components/map/MapToggleButton';
import { RestaurantsMap } from '@/components/map/RestaurantsMap';
import { RestaurantCard } from '@/components/RestaurantCard';
import { ReviewCard } from '@/components/ReviewCard';
import { SearchBar } from '@/components/SearchBar';
import { ScrollFade, useScrollFade } from '@/components/ScrollFade';
import { Section } from '@/components/Section';
import { TopBar } from '@/components/TopBar';
import { WeeklyChart } from '@/components/WeeklyChart';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useMapView } from '@/hooks/useMapView';
import { useOpenProfile } from '@/hooks/useOpenProfile';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import type { RestaurantStats } from '@/types/models';
import { deepen } from '@/utils/color';
import { DEFAULT_FILTERS } from '@/utils/restaurantFilters';

// Between Home's sections. Above spacing.xxl (Settings' 32): these are full rows of cards.
const SECTION_GAP = 40;

const openRestaurant = (r: { id: string | null }) => r.id && router.push(`/restaurant/${r.id}`);

export default function HomeScreen() {
  const { colors } = useTheme();
  const tabInset = useTabBarInset();
  const queryClient = useQueryClient();
  const [query, setQuery] = useState('');
  const debounced = useDebouncedValue(query, 300);
  const searching = debounced.trim().length > 0;
  const [refreshing, setRefreshing] = useState(false);
  // Every reviewed place on a map, in place of the list.
  const [showMap, setShowMap] = useMapView('home');
  // Tapping Home while on Home scrolls back to the top (nothing to do while the map shows).
  const scrollRef = useRef<ScrollViewInstance>(null);
  useScrollToTop(scrollRef);
  const fade = useScrollFade();

  const refresh = async () => {
    setRefreshing(true);
    await Promise.all([
      queryClient.refetchQueries({ queryKey: restaurantKeys.all, type: 'active' }),
      queryClient.refetchQueries({ queryKey: reviewKeys.all, type: 'active' }),
      queryClient.refetchQueries({ queryKey: friendKeys.all, type: 'active' }),
      queryClient.refetchQueries({ queryKey: watchlistKeys.all, type: 'active' }),
    ]);
    setRefreshing(false);
  };

  const searchRow = (
    <View style={styles.searchRow}>
      <SearchBar value={query} onChangeText={setQuery} />
      <MapToggleButton showingMap={showMap} onToggle={() => setShowMap(!showMap)} />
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
  );

  if (showMap) {
    return (
      <SafeAreaView edges={['top']} style={[styles.flex, { backgroundColor: colors.background }]}>
        <View style={[styles.top, styles.mapHeader]}>
          <TopBar />
          {searchRow}
          <AreaChips />
        </View>
        <HomeMap query={debounced} bottomInset={tabInset} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScrollFade scrollY={fade.scrollY}>
        <ScrollView
          onScroll={fade.onScroll}
          scrollEventThrottle={16}
          ref={scrollRef}
          contentContainerStyle={[styles.content, { paddingBottom: tabInset }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentInsetAdjustmentBehavior="automatic"
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accentText} />
          }>
          <View style={styles.top}>
            <TopBar />
            {searchRow}
          </View>

          {searching ? <SearchResults query={debounced} /> : <Discover />}
        </ScrollView>
      </ScrollFade>
    </SafeAreaView>
  );
}

/** Every reviewed place on a map; the search box narrows the pins by name. */
function HomeMap({ query, bottomInset }: { query: string; bottomInset: number }) {
  const places = useMapRestaurants({ ...DEFAULT_FILTERS, name: query });
  return (
    <RestaurantsMap
      restaurants={places.data}
      loading={places.isLoading}
      failed={places.isError}
      onRetry={() => places.refetch()}
      variant="card"
      showUnreviewed={!query.trim()}
      bottomInset={bottomInset}
      countSuffix={query.trim() ? `matching “${query.trim()}”` : undefined}
    />
  );
}

/** What Home shows when the search box is empty. */
function Discover() {
  const { colors } = useTheme();
  const chart = useWeeklyChart();
  const recent = useRecentReviews(10);
  const friendReviews = useFriendReviews(10);
  const friends = useFriends();
  const hasFriends = (friends.data?.length ?? 0) > 0;

  return (
    // Sections sit well apart, more than three times the gap under each heading, so each one
    // reads as its own block. Space alone separates them; no dividers.
    <View style={styles.sections}>
      <WeeklyChart
        entries={chart.data}
        onOpen={(e) => openRestaurant({ id: e.restaurant_id })}
        onOpenMap={(e) => router.push({ pathname: '/restaurant-map/[id]', params: { id: e.restaurant_id } })}
        onSeeAll={() => router.navigate('/restaurants')}>
        {chart.isLoading ? (
          <ActivityIndicator color={colors.accentText} />
        ) : chart.error ? (
          <LoadError onRetry={() => chart.refetch()} />
        ) : (
          <EmptyState
            icon="trophy-outline"
            title="No chart yet"
            message="The Top 10 comes out every Monday. Tap + to review a place, and it can make next week’s chart."
          />
        )}
      </WeeklyChart>

      <WatchlistReviews />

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
    </View>
  );
}

/**
 * The latest reviews of the places on your watchlist, yours included. Hidden until the list has a place
 * on it (You invites you to start one); with places but no reviews yet, names them instead.
 */
function WatchlistReviews() {
  const { colors } = useTheme();
  const watchlist = useWatchlist();
  const reviews = useWatchlistReviews(10);
  const places = watchlist.data ?? [];
  if (places.length === 0) return null;

  return (
    <Section
      title="From your watchlist"
      action={{
        label: 'Watchlist',
        accessibilityLabel: 'Open your watchlist',
        onPress: () => router.navigate({ pathname: '/profile', params: { focus: 'watchlist' } }),
      }}>
      {reviews.isLoading ? (
        <ActivityIndicator color={colors.accentText} />
      ) : reviews.error ? (
        <LoadError onRetry={() => reviews.refetch()} />
      ) : !reviews.data?.length ? (
        <View style={[styles.waiting, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <AppText color="textSecondary">
            Nobody has reviewed {places.length === 1 ? 'your place' : `your ${places.length} places`} yet.
            New reviews of {places.length === 1 ? 'it' : 'them'} will show here.
          </AppText>
          <View style={styles.chips}>
            {places.map((p) => (
              <Pressable
                key={p.restaurant.id}
                onPress={() => openRestaurant(p.restaurant)}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.chip,
                  { backgroundColor: pressed ? colors.border : colors.surfaceRaised },
                ]}>
                <AppText variant="label" numberOfLines={1} style={styles.chipText}>
                  {p.restaurant.name}
                </AppText>
              </Pressable>
            ))}
          </View>
        </View>
      ) : (
        <ReviewRow reviews={reviews.data} />
      )}
    </Section>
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
  mapHeader: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.md },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  addButton: {
    width: 42,
    height: 42,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bleed: { marginHorizontal: -spacing.lg },
  sections: { gap: SECTION_GAP },
  posters: { paddingHorizontal: spacing.lg, gap: spacing.md },
  list: { gap: spacing.md },
  waiting: { gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { maxWidth: '100%', paddingHorizontal: 11, paddingVertical: 5, borderRadius: radius.pill },
  chipText: { fontSize: 13, lineHeight: 17 },
});
