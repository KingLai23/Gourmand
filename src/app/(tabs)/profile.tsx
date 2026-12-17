import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams, useScrollToTop } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useFollowCounts } from '@/api/follows';
import { profileKeys, useMyProfile } from '@/api/profiles';
import { reviewKeys, useMyReviews } from '@/api/reviews';
import { useWatchlist, watchlistKeys } from '@/api/watchlist';
import { AppText } from '@/components/AppText';
import { useTabBarInset } from '@/components/FloatingTabBar';
import { AvatarPicker } from '@/components/AvatarPicker';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { LoadError } from '@/components/LoadError';
import { ProfileHeader } from '@/components/ProfileHeader';
import { ProfileStats } from '@/components/ProfileStats';
import { ReviewCard } from '@/components/ReviewCard';
import { ReviewFilterControls } from '@/components/ReviewFilterControls';
import { ScrollFade, useScrollFade } from '@/components/ScrollFade';
import { ReviewListSkeleton } from '@/components/Skeleton';
import { TopBar } from '@/components/TopBar';
import { UsernameEditor } from '@/components/UsernameEditor';
import { WatchlistShelf } from '@/components/WatchlistShelf';
import { useScrollGlide } from '@/hooks/useScrollGlide';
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

/** The "You" tab: your profile, stats, watchlist and reviews. */
export default function ProfileScreen() {
  const { colors } = useTheme();
  const tabInset = useTabBarInset();
  const queryClient = useQueryClient();
  const myProfile = useMyProfile();
  const { isLoading } = myProfile;
  const profile = myProfile.data ?? undefined;
  const followCounts = useFollowCounts(profile?.id);
  const reviews = useMyReviews();
  const [filters, setFilters] = useState<RestaurantReviewFilters>(DEFAULT_REVIEW_FILTERS);
  const [refreshing, setRefreshing] = useState(false);
  const [picking, setPicking] = useState(false);
  const scrollRef = useRef<ScrollViewInstance>(null);
  useScrollToTop(scrollRef);

  const fade = useScrollFade();
  const glide = useScrollGlide(scrollRef, fade.scrollY);

  // Links to "your watchlist" (Home, a full-list dialog, the Add screen) open You with
  // ?focus=watchlist. Once the section is laid out (after the profile and the watchlist load, so
  // the header above has its real height and the section its own), the page glides until the Watchlist sits in the middle of the
  // visible area, the screen above the floating tab bar. A short pause first lets the screen
  // appear, so you see it travel. Then the param is dropped, so coming back later doesn't scroll.
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const [watchlistBox, setWatchlistBox] = useState<{ y: number; height: number } | null>(null);
  const [viewportHeight, setViewportHeight] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);
  const glideTo = glide.glideTo;
  const watchlistLoading = useWatchlist().isLoading; // the same cached query the shelf shows
  useEffect(() => {
    if (focus !== 'watchlist' || !watchlistBox || !viewportHeight || !contentHeight || isLoading || watchlistLoading) {
      return;
    }
    const visible = viewportHeight - tabInset + spacing.lg;
    const centred = watchlistBox.y + watchlistBox.height / 2 - visible / 2;
    const target = Math.min(Math.max(centred, 0), Math.max(contentHeight - viewportHeight, 0));
    const timer = setTimeout(() => {
      glideTo(target);
      router.setParams({ focus: undefined });
    }, 250);
    return () => clearTimeout(timer);
  }, [focus, watchlistBox, viewportHeight, contentHeight, isLoading, watchlistLoading, tabInset, glideTo]);

  const mine = reviews.data ?? [];
  const stats = profileStats(mine);
  // Search covers the restaurant's name and city and your text; then the chips and the sort.
  const shown = applyReviewFilters(searchMyReviews(mine, filters.query), filters);

  const refresh = async () => {
    setRefreshing(true);
    await Promise.all([
      queryClient.refetchQueries({ queryKey: profileKeys.all, type: 'active' }),
      queryClient.refetchQueries({ queryKey: reviewKeys.all, type: 'active' }),
      queryClient.refetchQueries({ queryKey: watchlistKeys.all, type: 'active' }),
    ]);
    setRefreshing(false);
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScrollFade scrollY={fade.scrollY}>
        <ScrollView
          onScroll={fade.onScroll}
          scrollEventThrottle={16}
          ref={scrollRef}
          onLayout={(e) => setViewportHeight(e.nativeEvent.layout.height)}
          onContentSizeChange={(_, height) => setContentHeight(height)}
          // Touching the page takes over from a glide to the watchlist.
          onScrollBeginDrag={glide.stop}
          contentContainerStyle={[styles.content, { paddingBottom: tabInset }]}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accentText} />
          }>
          <TopBar
            trailing={
              <Pressable
                onPress={() => router.push('/settings')}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Settings"
                style={({ pressed }) => [
                  styles.settingsButton,
                  { backgroundColor: pressed ? colors.surfaceRaised : colors.surface, borderColor: colors.border },
                ]}>
                <Ionicons name="settings-outline" size={19} color={colors.text} />
              </Pressable>
            }
          />

          {profile || isLoading ? (
            // Your email isn't shown here: this page gets shown to people. It's in Settings.
            <ProfileHeader
              person={profile}
              joined={profile?.created_at}
              name={profile ? <UsernameEditor username={profile.username} /> : undefined}
              onEditPicture={() => setPicking(true)}
              follows={{
                counts: followCounts,
                onOpen: (list) => router.navigate({ pathname: '/followers', params: { list } }),
              }}
            />
          ) : (
            <LoadError title="Couldn’t load your profile" onRetry={() => myProfile.refetch()} />
          )}
          {profile && <AvatarPicker visible={picking} onClose={() => setPicking(false)} profile={profile} />}

          <ProfileStats stats={stats} loading={reviews.isLoading} />

          <View onLayout={(e) => setWatchlistBox({ y: e.nativeEvent.layout.y, height: e.nativeEvent.layout.height })}>
            <WatchlistShelf />
          </View>

          {/* My reviews */}
          <View style={styles.section}>
            <AppText variant="heading" accessibilityRole="header">
              My reviews
            </AppText>

            {mine.length >= REVIEW_FILTERS_FROM && (
              <ReviewFilterControls
                filters={filters}
                onChange={(patch) => setFilters((f) => ({ ...f, ...patch }))}
                placeholder="Search my reviews"
                shownCount={shown.length}
                totalCount={mine.length}
              />
            )}

            {reviews.isLoading ? (
              <ReviewListSkeleton />
            ) : reviews.error ? (
              <LoadError title="Couldn’t load your reviews" onRetry={() => reviews.refetch()} />
            ) : mine.length === 0 ? (
              <EmptyState
                icon="create-outline"
                title="No reviews yet"
                message="Rate the last place you ate at."
                action={<Button label="Write a review" icon="add" onPress={() => router.push('/review/new')} />}
              />
            ) : shown.length === 0 && isFiltering(filters) ? (
              <EmptyState
                icon="funnel-outline"
                title="No reviews match"
                message="Try fewer filters, a restaurant name, a city or a word from your review."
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
      </ScrollFade>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
  settingsButton: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: { gap: spacing.md, marginTop: spacing.sm },
});
