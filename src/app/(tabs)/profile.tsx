import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams, useScrollToTop } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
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

import { profileKeys, useMyProfile } from '@/api/profiles';
import { reviewKeys, useMyReviews } from '@/api/reviews';
import { useWatchlist, watchlistKeys } from '@/api/watchlist';
import { AppText } from '@/components/AppText';
import { useTabBarInset } from '@/components/FloatingTabBar';
import { Avatar } from '@/components/Avatar';
import { AvatarPicker } from '@/components/AvatarPicker';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { ProfileStats } from '@/components/ProfileStats';
import { ReviewCard } from '@/components/ReviewCard';
import { ReviewFilterControls } from '@/components/ReviewFilterControls';
import { ScrollFade, useScrollFade } from '@/components/ScrollFade';
import { TopBar } from '@/components/TopBar';
import { UsernameEditor } from '@/components/UsernameEditor';
import { WatchlistShelf } from '@/components/WatchlistShelf';
import { useScrollGlide } from '@/hooks/useScrollGlide';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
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
  const { session } = useAuth();
  const { data: profile, isLoading, error } = useMyProfile();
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

  const memberSince = profile
    ? new Date(profile.created_at).toLocaleDateString(undefined, {
        month: 'short',
        year: 'numeric',
      })
    : null;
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

          <View style={styles.header}>
            {/* The picture sits in a dashed accent ring; tapping it opens the picker, as its pencil
                badge says. */}
            <Pressable
              onPress={() => setPicking(true)}
              disabled={!profile}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Change your picture"
              style={({ pressed }) => [styles.ring, { borderColor: colors.accentText }, pressed && styles.pressed]}>
              <Avatar
                uri={profile?.avatar_url}
                choice={profile?.avatar_choice}
                name={profile?.username ?? '?'}
                size={64}
              />
              <View style={[styles.ringBadge, { backgroundColor: colors.text, borderColor: colors.background }]}>
                <Ionicons name="pencil" size={11} color={colors.background} />
              </View>
            </Pressable>
            {profile && (
              <AvatarPicker visible={picking} onClose={() => setPicking(false)} profile={profile} />
            )}
            <View style={styles.identity}>
              {isLoading ? (
                <ActivityIndicator color={colors.accentText} style={styles.alignStart} />
              ) : profile ? (
                <UsernameEditor username={profile.username} />
              ) : (
                <AppText variant="heading">Unknown user</AppText>
              )}
              <AppText variant="caption" color="textSecondary" numberOfLines={1}>
                {session?.user.email}
              </AppText>
              {memberSince && (
                <View style={[styles.since, { backgroundColor: colors.surfaceRaised }]}>
                  <Ionicons name="calendar-clear-outline" size={13} color={colors.textSecondary} />
                  <AppText variant="caption" style={styles.sinceText}>
                    Regular since {memberSince}
                  </AppText>
                </View>
              )}
            </View>
          </View>

          {error && (
            <AppText variant="caption" color="danger">
              Couldn&apos;t load your profile: {error.message}
            </AppText>
          )}

          <ProfileStats stats={stats} loading={reviews.isLoading} />

          <View onLayout={(e) => setWatchlistBox({ y: e.nativeEvent.layout.y, height: e.nativeEvent.layout.height })}>
            <WatchlistShelf />
          </View>

          {/* My reviews */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <AppText variant="heading" accessibilityRole="header">
                My reviews
              </AppText>
              <Button label="New" icon="add" compact onPress={() => router.push('/review/new')} />
            </View>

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
              <ActivityIndicator color={colors.accentText} />
            ) : reviews.error ? (
              <EmptyState
                icon="cloud-offline-outline"
                title="Couldn’t load your reviews"
                message="Pull down to try again."
              />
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
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md + 2 },
  identity: { flex: 1, gap: 3 },
  settingsButton: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: { padding: 4, borderRadius: radius.pill, borderWidth: 2, borderStyle: 'dashed' },
  pressed: { opacity: 0.7 },
  ringBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 26,
    height: 26,
    borderRadius: radius.pill,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  since: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 2,
    borderRadius: radius.pill,
  },
  sinceText: { fontFamily: fonts.medium },
  alignStart: { alignSelf: 'flex-start' },
  section: { gap: spacing.md, marginTop: spacing.sm },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
