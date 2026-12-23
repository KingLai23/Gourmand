import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useRestaurant } from '@/api/restaurants';
import { useCreateReview, useMyReviewFor } from '@/api/reviews';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { RatingBadge } from '@/components/RatingBadge';
import { ReviewForm } from '@/components/ReviewForm';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import type { Restaurant } from '@/types/models';
import { formatVisitDate, toISODate } from '@/utils/date';

/**
 * New review. Optional params: ?restaurantId=… (from a restaurant page: restaurant is fixed)
 * and ?q=… (search text from Home, used to start the restaurant search).
 */
export default function NewReviewScreen() {
  const { colors } = useTheme();
  const { restaurantId, q } = useLocalSearchParams<{ restaurantId?: string; q?: string }>();
  const prefilled = useRestaurant(restaurantId);
  const [chosen, setChosen] = useState<Restaurant | null>(null);
  const create = useCreateReview();

  const currentId = restaurantId ?? chosen?.id;
  const existing = useMyReviewFor(currentId);

  if (restaurantId && prefilled.isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.accentText} />
      </View>
    );
  }

  const already = existing.data ?? null;

  return (
    <ReviewForm
      initialDraft={{
        restaurantId: restaurantId ?? null,
        overall: null,
        food: null,
        service: null,
        atmosphere: null,
        value: null,
        body: '',
        visitedOn: toISODate(new Date()),
        photos: [],
      }}
      initialRestaurant={prefilled.data ?? null}
      restaurantLocked={!!restaurantId && !!prefilled.data}
      initialQuery={q}
      submitLabel="Post review"
      onRestaurantChange={setChosen}
      blockedReason={already ? 'You’ve already reviewed this restaurant.' : null}
      restaurantNotice={
        already ? (
          <View style={[styles.notice, { backgroundColor: colors.surface, borderColor: colors.accentText }]}>
            <View style={styles.noticeRow}>
              <RatingBadge value={already.overall} size="sm" />
              <AppText variant="label" style={styles.flex}>
                You reviewed this on {formatVisitDate(already.visited_on)}.
              </AppText>
            </View>
            <Button
              label="Edit my review"
              icon="create-outline"
              variant="secondary"
              onPress={() => router.replace(`/review/${already.id}/edit`)}
            />
          </View>
        ) : null
      }
      onSubmit={async (values) => {
        await create.mutateAsync(values);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        router.back();
        // Opened from a restaurant page: going back lands there. Otherwise, show the restaurant.
        if (!restaurantId) router.push(`/restaurant/${values.restaurantId}`);
      }}
    />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  notice: {
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  noticeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
