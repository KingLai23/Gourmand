import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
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

import { useFriends } from '@/api/friends';
import { useRestaurant, useRestaurantStats } from '@/api/restaurants';
import { RESTAURANT_REVIEWS_LIMIT, useRestaurantOverallScores, useRestaurantReviews } from '@/api/reviews';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { RatingBreakdown } from '@/components/RatingBreakdown';
import { ReviewCard } from '@/components/ReviewCard';
import { RestaurantHero } from '@/components/RestaurantHero';
import { ReviewFilterControls } from '@/components/ReviewFilterControls';
import { useCopyText } from '@/hooks/useCopyText';
import { useOpenProfile } from '@/hooks/useOpenProfile';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import { mapsUrl } from '@/utils/maps';
import {
  DEFAULT_REVIEW_FILTERS,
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
  const friends = useFriends();
  const friendIds = useMemo(() => new Set((friends.data ?? []).map((f) => f.id)), [friends.data]);
  const [filters, setFilters] = useState<RestaurantReviewFilters>(DEFAULT_REVIEW_FILTERS);
  const update = (patch: Partial<RestaurantReviewFilters>) => setFilters((f) => ({ ...f, ...patch }));
  const [refreshing, setRefreshing] = useState(false);
  const { copied, copy } = useCopyText();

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

  const place = restaurant.data;
  if (!place) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <EmptyState
          icon="alert-circle-outline"
          title="Restaurant not found"
          message={restaurant.error?.message}
          action={<Button label="Go back" variant="secondary" onPress={() => router.back()} />}
        />
      </View>
    );
  }

  const all = reviews.data ?? [];
  const mine = all.find((r) => r.user_id === myId) ?? null;
  // Your review first (when it passes the filters), then the rest in the chosen order.
  const shown = filterRestaurantReviews(all, filters, { myId, friendIds });
  const filtering = isFiltering(filters);
  // Friends who reviewed this place, other than you: the Friends chip only shows when there are some.
  const friendReviewCount = all.filter((r) => friendIds.has(r.user_id)).length;
  const s = stats.data;
  const reviewCount = s?.review_count ?? all.length;
  // Every review photo, newest review first (reviews arrive newest first).
  const photos = all.flatMap((r) => r.photo_paths);

  // Gourmand's own map when the place has a position; otherwise the phone's maps app can still search the address.
  const hasPosition = place.lat != null && place.lng != null;
  const openMap = () =>
    hasPosition
      ? router.push(`/restaurant-map/${place.id}`)
      : Linking.openURL(mapsUrl(place, Platform.OS)).catch(() => {
          /* No maps app or browser available: nothing useful to do. */
        });

  return (
    // The page itself shows the name, so the header stays blank (just the back button).
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={styles.content}
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accentText} />}>
        <RestaurantHero paths={photos} />
        <View style={styles.header}>
          <AppText variant="title" style={styles.name}>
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
                <Ionicons name={hasPosition ? 'map-outline' : 'location-outline'} size={16} color={colors.accentText} />
                <AppText color="textSecondary" style={styles.flex}>
                  {place.address}
                </AppText>
                <Ionicons name={hasPosition ? 'chevron-forward' : 'open-outline'} size={14} color={colors.textMuted} />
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
        </View>

        {s && reviewCount > 0 && (
          <RatingBreakdown
            overall={s.avg_overall}
            food={s.avg_food}
            service={s.avg_service}
            atmosphere={s.avg_atmosphere}
            reviewCount={reviewCount}
            // Every review's score; the listed (newest) reviews stand in until those arrive.
            overallScores={overallScores.data ?? all.map((r) => r.overall)}
          />
        )}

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

        <View style={styles.section}>
          <AppText variant="heading" accessibilityRole="header">
            Reviews
          </AppText>
          {reviews.isLoading && <ActivityIndicator color={colors.accentText} />}
          {reviews.error && (
            <AppText color="danger" variant="caption">
              Couldn’t load reviews. Pull down to try again.
            </AppText>
          )}
          {!reviews.isLoading && !reviews.error && all.length === 0 && (
            <EmptyState
              icon="chatbubbles-outline"
              title="No reviews yet"
              message="Be the first to rate this place."
            />
          )}
          {all.length > 1 && (
            <ReviewFilterControls
              filters={filters}
              onChange={update}
              placeholder="Search reviews or people"
              shownCount={shown.length}
              totalCount={all.length}
              friendReviewCount={friendReviewCount}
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
  );
}

const styles = StyleSheet.create({
  name: { fontSize: 22, lineHeight: 28 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
  header: { gap: spacing.xs },
  addressRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  addressLink: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: 44 },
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
