import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { profileKeys, useMyProfile } from '@/api/profiles';
import { reviewKeys, useMyReviews } from '@/api/reviews';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { ProfileStats } from '@/components/ProfileStats';
import { ReviewCard } from '@/components/ReviewCard';
import { ReviewFilterControls } from '@/components/ReviewFilterControls';
import { UsernameEditor } from '@/components/UsernameEditor';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import { profileStats, searchMyReviews } from '@/utils/profileStats';
import {
  DEFAULT_REVIEW_FILTERS,
  applyReviewFilters,
  isFiltering,
  type RestaurantReviewFilters,
} from '@/utils/reviewFilters';

/** The "You" tab: your profile, stats and reviews. */
export default function ProfileScreen() {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const { data: profile, isLoading, error } = useMyProfile();
  const reviews = useMyReviews();
  const [filters, setFilters] = useState<RestaurantReviewFilters>(DEFAULT_REVIEW_FILTERS);
  const [refreshing, setRefreshing] = useState(false);

  const memberSince = profile
    ? new Date(profile.created_at).toLocaleDateString(undefined, {
        month: 'long',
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
    ]);
    setRefreshing(false);
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accentText} />
        }>
        <View style={styles.header}>
          <Avatar uri={profile?.avatar_url} name={profile?.username ?? '?'} size={72} />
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
              <AppText variant="caption" color="textMuted">
                Member since {memberSince}
              </AppText>
            )}
          </View>
        </View>

        {error && (
          <AppText variant="caption" color="danger">
            Couldn&apos;t load your profile: {error.message}
          </AppText>
        )}

        <ProfileStats stats={stats} loading={reviews.isLoading} />

        {/* My reviews */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <AppText variant="heading" accessibilityRole="header">
              My reviews
            </AppText>
            <Button label="New" icon="add" variant="secondary" onPress={() => router.push('/review/new')} />
          </View>

          {mine.length > 1 && (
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
                  onPress={() => router.push(`/restaurant/${r.restaurant_id}`)}
                />
              ))}
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  identity: { flex: 1, gap: 2 },
  alignStart: { alignSelf: 'flex-start' },
  section: { gap: spacing.md, marginTop: spacing.sm },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
