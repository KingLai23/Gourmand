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

import { restaurantKeys, useMapRestaurants, useRestaurantSearch, useWeeklyChart } from '@/api/restaurants';
import { followKeys, useConnections } from '@/api/follows';
import { reviewKeys, useFollowingReviews, useRecentReviews, type FeedReview } from '@/api/reviews';
import { useWatchlist, useWatchlistReviews, watchlistKeys } from '@/api/watchlist';
import { AppText } from '@/components/AppText';
import { useTabBarInset } from '@/components/FloatingTabBar';
import { Button } from '@/components/Button';
import { SNOW_ROOM } from '@/components/Christmas';
import { EmptyState } from '@/components/EmptyState';
import { LoadError } from '@/components/LoadError';
import { AreaChips } from '@/components/map/AreaChips';
import { MapToggleButton } from '@/components/map/MapToggleButton';
import { RestaurantsMap } from '@/components/map/RestaurantsMap';
import { RestaurantCard } from '@/components/RestaurantCard';
import { RatingBadge } from '@/components/RatingBadge';
import { ReviewCard } from '@/components/ReviewCard';
import { ChartSkeleton, ReviewRowSkeleton } from '@/components/Skeleton';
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
      queryClient.refetchQueries({ queryKey: followKeys.all, type: 'active' }),
      queryClient.refetchQueries({ queryKey: watchlistKeys.all, type: 'active' }),
    ]);
    setRefreshing(false);
  };

  const searchRow = (
    <View style={styles.searchRow}>
      <SearchBar value={query} onChangeText={setQuery} />
      <MapToggleButton showingMap={showMap} onToggle={() => setShowMap(!showMap)} />
      {/* Writing a review is the + in the middle of the tab bar. */}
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

          {searching ? <SearchResults query={debounced} /> : <Discover onRetryAll={refresh} />}
        </ScrollView>
      </ScrollFade>
    </SafeAreaView>
  );
}

/** Every reviewed place on a map; the search box narrows the pins by name. */
function HomeMap({ query, bottomInset }: { query: string; bottomInset: number }) {
  const places = useMapRestaurants({ ...DEFAULT_FILTERS, name: query });
  // Unreviewed places come from Google, which is for signed-in people only.
  const signedIn = useAuth().session !== null;
  return (
    <RestaurantsMap
      restaurants={places.data}
      loading={places.isLoading}
      failed={places.isError}
      onRetry={() => places.refetch()}
      variant="card"
      showUnreviewed={signedIn && !query.trim()}
      bottomInset={bottomInset}
      countSuffix={query.trim() ? `matching “${query.trim()}”` : undefined}
    />
  );
}

/** What Home shows when the search box is empty. */
function Discover({ onRetryAll }: { onRetryAll: () => void }) {
  // Without an account, Home is the Top 10 and everyone's reviews (user request 2026-12-18).
  const signedIn = useAuth().session !== null;
  const chart = useWeeklyChart();
  const recent = useRecentReviews(10);
  const followingReviews = useFollowingReviews(10);
  const connections = useConnections();
  const followsAnyone = (connections.data?.following.length ?? 0) > 0;
  const waiting = connections.data?.sent.length ?? 0;

  // Offline, or the server is down: one message for the page, not one in every section.
  if (chart.isError && recent.isError) return <LoadError onRetry={onRetryAll} />;

  // Nobody has reviewed anything yet: one invitation in place of an empty chart and an empty feed.
  const firstRun = chart.isSuccess && recent.isSuccess && !chart.data.length && !recent.data.length;
  // An empty feed is left out rather than shown as an empty box.
  const showRecent = !(recent.isSuccess && !recent.data.length);

  return (
    // Sections sit well apart, more than three times the gap under each heading, so each one
    // reads as its own block. Space alone separates them; no dividers.
    <View style={styles.sections}>
      {firstRun ? (
        <FirstReview />
      ) : (
        <WeeklyChart
          entries={chart.data}
          onOpen={(e) => openRestaurant({ id: e.restaurant_id })}
          onOpenMap={(e) => router.push({ pathname: '/restaurant-map/[id]', params: { id: e.restaurant_id } })}
          onSeeAll={() => router.navigate('/restaurants')}>
          {chart.isLoading ? (
            <ChartSkeleton />
          ) : chart.error ? (
            <LoadError onRetry={() => chart.refetch()} />
          ) : (
            <EmptyState
              icon="trophy-outline"
              title="No chart yet"
              message={
                signedIn
                  ? 'The Top 10 comes out every Monday. Tap + to review a place, and it can make next week’s chart.'
                  : 'The Top 10 comes out every Monday.'
              }
            />
          )}
        </WeeklyChart>
      )}

      {signedIn && <WatchlistReviews />}

      {/* People you follow first: their opinions are the point of the app. Everyone's reviews follow. */}
      {signedIn && (
        <Section
          title="From people you follow"
          action={
            followsAnyone
              ? {
                  label: 'Following',
                  accessibilityLabel: 'Open Followers',
                  onPress: () => router.navigate('/followers'),
                }
              : undefined
          }>
          {followingReviews.isLoading || connections.isLoading ? (
            <ReviewRowSkeleton />
          ) : followingReviews.error || connections.error ? (
            // A failed list would otherwise read as following nobody.
            <LoadError
              onRetry={() => {
                connections.refetch();
                followingReviews.refetch();
              }}
            />
          ) : !followsAnyone ? (
            waiting > 0 ? (
              <EmptyState
                icon="hourglass-outline"
                title={waiting === 1 ? 'Your follow request is waiting' : `Your ${waiting} follow requests are waiting`}
                message="Once someone accepts, their latest reviews show here."
              />
            ) : (
              <EmptyState
                icon="people-outline"
                title="See what people you trust think"
                message="Follow people to see their latest reviews here."
                action={
                  <Button label="Find people" icon="person-add-outline" onPress={() => router.push('/find-people')} />
                }
              />
            )
          ) : !followingReviews.data?.length ? (
            <EmptyState
              icon="chatbubble-ellipses-outline"
              title="The people you follow haven’t posted any reviews yet"
            />
          ) : (
            <ReviewRow reviews={followingReviews.data} />
          )}
        </Section>
      )}

      {!firstRun && showRecent && (
        <Section title="Recently reviewed">
          {recent.isLoading ? (
            <ReviewRowSkeleton />
          ) : recent.error ? (
            <LoadError onRetry={() => recent.refetch()} />
          ) : (
            <ReviewRow reviews={recent.data ?? []} />
          )}
        </Section>
      )}
    </View>
  );
}

/**
 * First run, before anyone has reviewed anything: an invitation to write the first review, in place
 * of an empty chart and an empty feed. The stickers show the scale it'll be scored on.
 */
function FirstReview() {
  const { colors } = useTheme();
  const signedIn = useAuth().session !== null;
  return (
    <View style={[styles.welcome, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {/* Examples, not data: hidden from screen readers. */}
      <View style={styles.stickers} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <RatingBadge value={6.2} size="md" showLabel tilt={-6} />
        <RatingBadge value={7.8} size="md" showLabel tilt={4} />
        <RatingBadge value={9.1} size="lg" showLabel tilt={-3} />
      </View>
      <View style={styles.welcomeText}>
        <AppText variant="heading" accessibilityRole="header">
          Start your food diary
        </AppText>
        <AppText color="textSecondary">
          Score a place you’ve eaten at from 0 to 10 for food, service, atmosphere and value. Every review can
          make next Monday’s Top 10.
        </AppText>
      </View>
      {signedIn ? (
        <Button label="Write your first review" icon="add" onPress={() => router.push('/review/new')} />
      ) : (
        <Button label="Sign in to write the first review" variant="secondary" onPress={() => router.push('/sign-in')} />
      )}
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
        <ReviewRowSkeleton />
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
                hitSlop={{ top: 6, bottom: 6 }}
                accessibilityRole="button"
                accessibilityHint="Opens the restaurant"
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
      style={[styles.bleed, styles.snowRoom]}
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
  const signedIn = useAuth().session !== null;

  if (search.isLoading) return <ActivityIndicator color={colors.accentText} />;
  if (search.error) return <LoadError onRetry={() => search.refetch()} />;

  if (results.length === 0) {
    return (
      <EmptyState
        icon="search-outline"
        title={`No reviews for “${trimmed}” yet`}
        message={signedIn ? 'Be the first to review it.' : 'Sign in to be the first to review it.'}
        action={
          signedIn ? (
            <Button
              label="Review it"
              icon="add"
              onPress={() => router.push({ pathname: '/review/new', params: { q: trimmed } })}
            />
          ) : (
            <Button label="Sign in" variant="secondary" onPress={() => router.push('/sign-in')} />
          )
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

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.xl, paddingBottom: spacing.xxl },
  top: { gap: spacing.md },
  mapHeader: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.md },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  bleed: { marginHorizontal: -spacing.lg },
  sections: { gap: SECTION_GAP },
  // Room above the cards for Christmas snow on their corners, taken back so nothing moves.
  snowRoom: { marginTop: -SNOW_ROOM },
  posters: { paddingHorizontal: spacing.lg, paddingTop: SNOW_ROOM, gap: spacing.md },
  list: { gap: spacing.md },
  waiting: { gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1 },
  // 36 tall plus 6 of hit slop above and below makes 48; the 12 between rows keeps the slops apart.
  chips: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.sm, rowGap: spacing.md },
  chip: { maxWidth: '100%', minHeight: 36, justifyContent: 'center', paddingHorizontal: 14, borderRadius: radius.pill },
  chipText: { fontSize: 13, lineHeight: 17 },
  welcome: { gap: spacing.lg, padding: spacing.xl, borderRadius: radius.xl, borderWidth: 1 },
  stickers: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md },
  welcomeText: { gap: spacing.xs },
});
