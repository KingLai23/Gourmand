import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useDeleteReview, useReview, useUpdateReview } from '@/api/reviews';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { ReviewForm } from '@/components/ReviewForm';
import { useDialog } from '@/hooks/useDialog';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/theme/ThemeProvider';

export default function EditReviewScreen() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const review = useReview(id);
  const update = useUpdateReview(id, review.data?.photo_paths ?? []);
  const remove = useDeleteReview(id);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [dialog, showDialog] = useDialog();

  if (review.isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.accentText} />
      </View>
    );
  }

  const data = review.data;
  if (!data || data.user_id !== session?.user.id) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <EmptyState
          icon="alert-circle-outline"
          title={data ? 'Not your review' : 'Review not found'}
          message={data ? 'You can only edit your own reviews.' : review.error?.message}
          action={<Button label="Go back" variant="secondary" onPress={() => router.back()} />}
        />
      </View>
    );
  }

  const deleteReview = async () => {
    setConfirmingDelete(false);
    try {
      await remove.mutateAsync();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.back();
    } catch (e) {
      showDialog({ title: 'Couldn’t delete', message: e instanceof Error ? e.message : 'Please try again.' });
    }
  };

  return (
    <>
      <ReviewForm
        initialDraft={{
          restaurantId: data.restaurant_id,
          overall: data.overall,
          food: data.food,
          service: data.service,
          atmosphere: data.atmosphere,
          value: data.value ?? null,
          body: data.body ?? '',
          visitedOn: data.visited_on,
          photos: data.photo_paths.map((path) => ({ kind: 'stored', path, key: path })),
        }}
        initialRestaurant={data.restaurant}
        restaurantLocked
        valueOptional={data.value == null}
        submitLabel="Save changes"
        allowLeave={remove.isPending || remove.isSuccess}
        onSubmit={async (values) => {
          await update.mutateAsync(values);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          router.back();
        }}
        footer={
          <Button
            label="Delete review"
            icon="trash-outline"
            variant="danger"
            loading={remove.isPending}
            onPress={() => setConfirmingDelete(true)}
          />
        }
      />
      <ConfirmDialog
        visible={confirmingDelete}
        title="Delete this review?"
        message="This can’t be undone."
        confirmLabel="Delete"
        destructive
        onCancel={() => setConfirmingDelete(false)}
        onConfirm={deleteReview}
      />
      {dialog}
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
});
