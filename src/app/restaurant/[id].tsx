import * as Haptics from 'expo-haptics';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useFollowingIds } from '@/api/follows';
import { useRestaurant, useRestaurantStats } from '@/api/restaurants';
import { RESTAURANT_REVIEWS_LIMIT, useRestaurantOverallScores, useRestaurantReviews } from '@/api/reviews';
import {
  WATCHLIST_LIMIT,
  useAddToWatchlist,
  useIsWatching,
  useRemoveFromWatchlist,
  useWatchlist,
} from '@/api/watchlist';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { GoogleMapsChip } from '@/components/GoogleMapsChip';
import { LoadError } from '@/components/LoadError';
import { RatingBreakdown } from '@/components/RatingBreakdown';
import { ReviewCard } from '@/components/ReviewCard';
import { RestaurantHero } from '@/components/RestaurantHero';
import { ReviewFilterControls } from '@/components/ReviewFilterControls';
import { ScrollFade, useScrollFade } from '@/components/ScrollFade';
import { ReviewListSkeleton } from '@/components/Skeleton';
import { useCopyText } from '@/hooks/useCopyText';
import { useDialog } from '@/hooks/useDialog';
import { useOpenProfile } from '@/hooks/useOpenProfile';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing, typography } from '@/theme/tokens';
import { mapsUrl } from '@/utils/maps';
import {
  DEFAULT_REVIEW_FILTERS,
  REVIEW_FILTERS_FROM,
  filterRestaurantReviews,
  isFiltering,
  type RestaurantReviewFilters,
} from '@/utils/reviewFilters';

export default function RestaurantDetailScreen() {
  const { colors } = useTheme();
  const openProfile = useOpenProfile();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const myId = session?.user.id;

  const restaurant = useRestaurant(id);
  const stats = useRestaurantStats(id);
  const reviews = useRestaurantReviews(id);
  const overallScores = useRestaurantOverallScores(id);
  const followingIds = useFollowingIds();
  const [filters, setFilters] = useState<RestaurantReviewFilters>(DEFAULT_REVIEW_FILTERS);
  const update = (patch: Partial<RestaurantReviewFilters>) => setFilters((f) => ({ ...f, ...patch }));
  const [refreshing, setRefreshing] = useState(false);
  const { copied, copy } = useCopyText();
  // The name moves into the header once the big name has scrolled under it.
  const [nameEnd, setNameEnd] = useState<number | null>(null); // the name's bottom, within its block
  const [headerY, setHeaderY] = useState(0);
  const [showTitle, setShowTitle] = useState(false);
  // Content fades out under the header as you scroll, as on the tabs.
  const fade = useScrollFade();

  const refresh = async () => {
    setRefreshing(true);
    await Promise.all([restaurant.refetch(), stats.refetch(), reviews.refetch(), overallScores.refetch()]);
    setRefreshing(false);
  };

  if (restaurant.isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.accentText} />
      </View>
    );
  }

  // Couldn't ask (offline, server down) is not the same as "there's no such place".
  if (restaurant.isError) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <LoadError
          title="Couldn’t load this place"
          onRetry={() => restaurant.refetch()}
          secondary={{ label: 'Go back', onPress: () => router.back() }}
        />
      </View>
    );
  }

  const place = restaurant.data;
  if (!place) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <EmptyState
          icon="alert-circle-outline"
          title="Restaurant not found"
          action={<Button label="Go back" variant="secondary" onPress={() => router.back()} />}
        />
      </View>
    );
  }

  const all = reviews.data ?? [];
  const mine = all.find((r) => r.user_id === myId) ?? null;
  // Your review first (when it passes the filters), then the rest in the chosen order.
  const shown = filterRestaurantReviews(all, filters, { myId, followingIds });
  const filtering = isFiltering(filters);
  // People you follow who reviewed this place: the Following chip only shows when there are some.
  const followingReviewCount = all.filter((r) => followingIds.has(r.user_id)).length;
  const s = stats.data;
  const reviewCount = s?.review_count ?? all.length;
  // Every review photo, newest review first (reviews arrive newest first). Until the reviews arrive,
  // the cover from the averages (already known from the list you tapped) holds the photo's place,
  // so the top doesn't jump from the monogram to the photo.
  const photos = all.flatMap((r) => r.photo_paths);
  const heroPaths = photos.length > 0 ? photos : s?.cover_photo_path ? [s.cover_photo_path] : [];
  // Loaded, and nobody has reviewed it: the empty message offers the review instead of the button row.
  const noReviews = !reviews.isLoading && !reviews.error && all.length === 0;

  // Gourmand's own map when the place has a position; otherwise the phone's maps app can still search the address.
  const hasPosition = place.lat != null && place.lng != null;
  const openMap = () =>
    hasPosition
      ? router.push(`/restaurant-map/${place.id}`)
      : Linking.openURL(mapsUrl(place, Platform.OS)).catch(() => {
          /* No maps app or browser available: nothing useful to do. */
        });

  return (
    // The page shows the name, so the header is blank (just the back button) until it scrolls away.
    <View style={[styles.fill, { backgroundColor: colors.background }]}>
      <ScrollFade scrollY={fade.scrollY}>
        <ScrollView
          style={{ backgroundColor: colors.background }}
          contentContainerStyle={styles.content}
          contentInsetAdjustmentBehavior="automatic"
          scrollEventThrottle={16}
          onScroll={(e) => {
            fade.onScroll(e);
            const past = nameEnd != null && e.nativeEvent.contentOffset.y > headerY + nameEnd;
            if (past !== showTitle) setShowTitle(past);
          }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accentText} />}>
          <Stack.Screen options={{ title: showTitle ? place.name : '' }} />
          <RestaurantHero paths={heroPaths} name={place.name} />
          <View style={styles.header} onLayout={(e) => setHeaderY(e.nativeEvent.layout.y)}>
            <AppText
              variant="title"
              accessibilityRole="header"
              style={styles.name}
              onLayout={(e) => setNameEnd(e.nativeEvent.layout.y + e.nativeEvent.layout.height)}>
              {place.name}
            </AppText>
            {place.address && (
              <View style={styles.addressRow}>
                <Pressable
                  onPress={openMap}
                  onLongPress={() => copy(place.address!, 'Address copied')}
                  accessibilityRole={hasPosition ? 'button' : 'link'}
                  accessibilityLabel={`${place.address}. ${hasPosition ? 'Show on map' : 'Open in Maps'}`}
                  accessibilityHint="Long press to copy the address"
                  style={({ pressed }) => [styles.addressLink, { opacity: pressed ? 0.6 : 1 }]}>
                  <Ionicons
                    name={hasPosition ? 'map-outline' : 'location-outline'}
                    size={18}
                    color={colors.accentText}
                    style={styles.addressIcon}
                  />
                  <AppText color="textSecondary" style={styles.flex}>
                    {place.address}
                  </AppText>
                  <Ionicons
                    name={hasPosition ? 'chevron-forward' : 'open-outline'}
                    size={14}
                    color={colors.textMuted}
                    style={styles.addressChevron}
                  />
                </Pressable>
                <Pressable
                  onPress={() => copy(place.address!, 'Address copied')}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={copied ? 'Address copied' : 'Copy address'}
                  style={({ pressed }) => [
                    styles.copyButton,
                    {
                      backgroundColor: pressed ? colors.surfaceRaised : colors.surface,
                      borderColor: copied ? colors.accent : colors.border,
                    },
                  ]}>
                  <Ionicons
                    name={copied ? 'checkmark' : 'copy-outline'}
                    size={16}
                    color={copied ? colors.accentText : colors.textSecondary}
                  />
                </Pressable>
              </View>
            )}
            <GoogleMapsChip place={place} signedIn={!!session} />
          </View>

          {stats.isError ? (
            <LoadError
              title="Couldn’t load the scores"
              onRetry={() => {
                stats.refetch();
                overallScores.refetch();
              }}
            />
          ) : s && reviewCount > 0 ? (
            <RatingBreakdown
              overall={s.avg_overall}
              food={s.avg_food}
              service={s.avg_service}
              atmosphere={s.avg_atmosphere}
              value={s.avg_value}
              reviewCount={reviewCount}
              // Every review's score; the listed (newest) reviews stand in until those arrive.
              overallScores={overallScores.data ?? all.map((r) => r.overall)}
            />
          ) : null}

          {/* Without an account (2026-12-18): one way in, in place of Review and Watch. */}
          {!session && (
            <Button
              label={noReviews ? 'Sign in to write the first review' : 'Sign in to review this place'}
              variant="secondary"
              onPress={() => router.push('/sign-in')}
            />
          )}

          {session && (
            <View style={styles.actions}>
              {!noReviews && (
                <View style={styles.flex}>
                  {mine ? (
                    <Button
                      label="Edit my review"
                      icon="create-outline"
                      variant="secondary"
                      onPress={() => router.push(`/review/${mine.id}/edit`)}
                    />
                  ) : (
                    <Button
                      label="Review this place"
                      icon="add"
                      disabled={reviews.isLoading}
                      onPress={() => router.push({ pathname: '/review/new', params: { restaurantId: place.id } })}
                    />
                  )}
                </View>
              )}
              <WatchButton restaurantId={place.id} name={place.name} />
            </View>
          )}

          <View style={styles.section}>
            <AppText variant="heading" accessibilityRole="header">
              Reviews
            </AppText>
            {reviews.isLoading && <ReviewListSkeleton />}
            {reviews.error && <LoadError title="Couldn’t load the reviews" onRetry={() => reviews.refetch()} />}
            {noReviews && (
              <EmptyState
                icon="chatbubbles-outline"
                title="No reviews yet"
                message="Be the first to rate this place."
                action={
                  // Without an account, the sign-in button above the reviews is the way in.
                  session ? (
                    <Button
                      label="Write the first review"
                      icon="add"
                      onPress={() => router.push({ pathname: '/review/new', params: { restaurantId: place.id } })}
                    />
                  ) : undefined
                }
              />
            )}
            {all.length >= REVIEW_FILTERS_FROM && (
              <ReviewFilterControls
                filters={filters}
                onChange={update}
                placeholder="Search reviews or people"
                shownCount={shown.length}
                totalCount={all.length}
                followingReviewCount={followingReviewCount}
              />
            )}
            {filtering && all.length > 0 && shown.length === 0 && (
              <EmptyState
                icon="funnel-outline"
                title="No reviews match"
                message="Try fewer filters or a different word."
                action={
                  <Button
                    label="Clear filters"
                    variant="secondary"
                    onPress={() => setFilters((f) => ({ ...DEFAULT_REVIEW_FILTERS, sort: f.sort }))}
                  />
                }
              />
            )}
            {shown.map((r) => {
              const isMine = r.user_id === myId;
              return (
                <ReviewCard
                  key={r.id}
                  review={r}
                  author={r.author}
                  isMine={isMine}
                  onPress={isMine ? () => router.push(`/review/${r.id}/edit`) : undefined}
                  onAuthorPress={() => openProfile(r.user_id)}
                />
              );
            })}
            {all.length >= RESTAURANT_REVIEWS_LIMIT && (
              <AppText variant="caption" color="textMuted" style={styles.centerText}>
                Showing the latest {RESTAURANT_REVIEWS_LIMIT} reviews.
              </AppText>
            )}
          </View>
        </ScrollView>
      </ScrollFade>
    </View>
  );
}

/** Adds the place to your watchlist, or takes it off. A full list says so instead of adding. */
function WatchButton({ restaurantId, name }: { restaurantId: string; name: string }) {
  const { colors } = useTheme();
  const watchlist = useWatchlist();
  const watching = useIsWatching(restaurantId);
  const add = useAddToWatchlist();
  const remove = useRemoveFromWatchlist();
  const [dialog, showDialog] = useDialog();
  const busy = add.isPending || remove.isPending;
  const full = (watchlist.data?.length ?? 0) >= WATCHLIST_LIMIT;

  const onError = (e: Error) => showDialog({ title: 'Something went wrong', message: e.message });
  const toggle = () => {
    if (watching) {
      remove.mutate(restaurantId, { onError });
    } else if (full) {
      showDialog({
        title: 'Your watchlist is full',
        message: `Remove a place to make room for ${name}.`,
        confirmLabel: 'Open watchlist',
        cancelLabel: 'Not now',
        onConfirm: () => router.navigate({ pathname: '/profile', params: { focus: 'watchlist' } }),
      });
    } else {
      add.mutate(restaurantId, {
        onSuccess: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}),
        onError,
      });
    }
  };

  return (
    <>
      <Pressable
        onPress={toggle}
        disabled={watching === undefined || busy}
        accessibilityRole="button"
        accessibilityLabel={watching ? 'On your watchlist. Remove it' : 'Add to your watchlist'}
        accessibilityState={{ busy, disabled: watching === undefined }}
        style={({ pressed }) => [
          styles.watch,
          {
            backgroundColor: pressed ? colors.surfaceRaised : colors.surface,
            borderColor: watching ? colors.accentText : colors.border,
            opacity: watching === undefined ? 0.5 : 1,
          },
        ]}>
        {/* An invisible "Watching" sets the width, so the button (and the review button beside it)
            keeps one size whether it says Watch or Watching, at any text size. */}
        <View style={[styles.watchContent, styles.watchSizer]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Ionicons name="bookmark" size={17} />
          <AppText variant="label">Watching</AppText>
        </View>
        <View style={[StyleSheet.absoluteFill, styles.watchContent]}>
          {busy ? (
            <ActivityIndicator size="small" color={colors.accentText} />
          ) : (
            <>
              <Ionicons
                name={watching ? 'bookmark' : 'bookmark-outline'}
                size={17}
                color={watching ? colors.accentText : colors.text}
              />
              <AppText variant="label" style={{ color: watching ? colors.accentText : colors.text }}>
                {watching ? 'Watching' : 'Watch'}
              </AppText>
            </>
          )}
        </View>
      </Pressable>
      {dialog}
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  name: { fontSize: 22, lineHeight: 28 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  watch: {
    minHeight: 46,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: 999,
    borderWidth: 1,
  },
  watchContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  watchSizer: { opacity: 0 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
  header: { gap: spacing.xs },
  addressRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  // Top-aligned so the map icon sits on the address's first line, however many lines it takes; the
  // padding keeps one line at the 44 pt touch height.
  addressLink: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    minHeight: 44,
    paddingVertical: (44 - typography.body.lineHeight) / 2,
  },
  addressIcon: { marginTop: (typography.body.lineHeight - 18) / 2 },
  addressChevron: { alignSelf: 'center' },
  copyButton: {
    width: 38,
    height: 38,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  section: { gap: spacing.md, marginTop: spacing.sm },
  centerText: { textAlign: 'center' },
});
