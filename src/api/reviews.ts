import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';

import { restaurantKeys } from '@/api/restaurants';
import { useAuth } from '@/lib/auth';
import { deleteReviewPhotos, uploadDraftPhotos } from '@/lib/reviewPhotos';
import { supabase } from '@/lib/supabase';
import type { Profile, Restaurant, Review } from '@/types/models';
import { fetchAllPages } from '@/utils/paging';
import { removedPhotoPaths } from '@/utils/photos';
import type { ReviewValues } from '@/utils/validation';

export type ReviewWithRestaurant = Review & { restaurant: Restaurant | null };
export type ReviewAuthor = Pick<Profile, 'username' | 'avatar_url' | 'avatar_choice'>;
export type ReviewWithAuthor = Review & { author: ReviewAuthor | null };

/** Most reviews a restaurant page loads at once. */
export const RESTAURANT_REVIEWS_LIMIT = 100;

export const reviewKeys = {
  all: ['reviews'] as const,
  byId: (id: string | undefined) => ['reviews', 'byId', id] as const,
  mineFor: (userId: string | undefined, restaurantId: string | undefined) =>
    ['reviews', 'mine', userId, restaurantId] as const,
  forRestaurant: (restaurantId: string | undefined) => ['reviews', 'restaurant', restaurantId] as const,
  overallFor: (restaurantId: string | undefined) => ['reviews', 'overall', restaurantId] as const,
};

/**
 * Reviews and restaurant stats both change when a review is written, edited or deleted, and so do
 * the scores on watchlist cards. ['watchlist'] is watchlistKeys.all, written out because
 * api/watchlist imports this file.
 */
function invalidateAfterWrite(queryClient: QueryClient) {
  queryClient.invalidateQueries({ queryKey: reviewKeys.all });
  queryClient.invalidateQueries({ queryKey: restaurantKeys.all });
  queryClient.invalidateQueries({ queryKey: ['watchlist'] });
}

export function reviewSaveErrorMessage(error: { code?: string; message?: string }): string {
  switch (error.code) {
    case '23505': // reviews_one_per_user
      return 'You’ve already reviewed this restaurant. Edit that review instead.';
    case '23514': // rating / date checks
      return 'Something in the review is out of range. Ratings go from 0 to 10.';
    case '22001': // body longer than 500
      return 'Keep the review to 500 characters.';
    case '42501': // RLS: not your review
      return 'You can only change your own reviews.';
    default:
      return error.message || 'Could not save the review. Please try again.';
  }
}

function toRow(values: ReviewValues) {
  return {
    overall: values.overall,
    food: values.food,
    service: values.service,
    atmosphere: values.atmosphere,
    value: values.value,
    body: values.body === '' ? null : values.body,
    visited_on: values.visitedOn,
  };
}

/** One review with its restaurant (for the edit screen). */
export function useReview(id: string | undefined) {
  return useQuery({
    queryKey: reviewKeys.byId(id),
    enabled: !!id,
    queryFn: async (): Promise<ReviewWithRestaurant> => {
      const { data, error } = await supabase
        .from('reviews')
        .select('*, restaurant:restaurants(*)')
        .eq('id', id!)
        .single();
      if (error) throw error;
      return data;
    },
  });
}

/** The signed-in user's review of a restaurant, or null if they haven't reviewed it. */
export function useMyReviewFor(restaurantId: string | undefined) {
  const { session } = useAuth();
  const userId = session?.user.id;
  return useQuery({
    queryKey: reviewKeys.mineFor(userId, restaurantId),
    enabled: !!userId && !!restaurantId,
    queryFn: async (): Promise<Review | null> => {
      const { data, error } = await supabase
        .from('reviews')
        .select('*')
        .eq('user_id', userId!)
        .eq('restaurant_id', restaurantId!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export type FeedReview = ReviewWithAuthor & {
  restaurant: Pick<Restaurant, 'id' | 'name' | 'city'> | null;
};

/** The latest reviews from everyone, for Home's "Recently Reviewed". */
export function useRecentReviews(limit = 10) {
  return useQuery({
    queryKey: [...reviewKeys.all, 'recent', limit] as const,
    queryFn: async (): Promise<FeedReview[]> => {
      const { data, error } = await supabase
        .from('reviews')
        .select('*, author:profiles(username, avatar_url, avatar_choice), restaurant:restaurants(id, name, city)')
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data;
    },
  });
}

/** The latest reviews by the people the signed-in user follows, for Home's "From people you follow". */
export function useFollowingReviews(limit = 10) {
  const { session } = useAuth();
  const userId = session?.user.id;
  return useQuery({
    queryKey: [...reviewKeys.all, 'following', userId, limit] as const,
    enabled: !!userId,
    queryFn: async (): Promise<FeedReview[]> => {
      const { data, error } = await supabase
        .rpc('following_reviews')
        .select('*, author:profiles(username, avatar_url, avatar_choice), restaurant:restaurants(id, name, city)')
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data;
    },
  });
}

export type MyReview = Review & { restaurant: Pick<Restaurant, 'id' | 'name' | 'city'> | null };

/** All of the signed-in user's reviews (newest first), for the You tab. */
export function useMyReviews() {
  const { session } = useAuth();
  return useUserReviews(session?.user.id);
}

/** All of one person's reviews, newest first, with the restaurant. */
export function useUserReviews(userId: string | undefined) {
  return useQuery({
    queryKey: [...reviewKeys.all, 'user', userId] as const,
    enabled: !!userId,
    queryFn: async (): Promise<MyReview[]> => {
      const { data, error } = await supabase
        .from('reviews')
        .select('*, restaurant:restaurants(id, name, city)')
        .eq('user_id', userId!)
        .order('created_at', { ascending: false })
        .limit(1000);
      if (error) throw error;
      return data;
    },
  });
}

/** Everyone's reviews of a restaurant, newest first, with the author's name and photo. */
/**
 * The overall score of every review of a restaurant, for its ratings spread. The page lists only the
 * newest RESTAURANT_REVIEWS_LIMIT reviews, but the spread and the review count beside it cover all.
 */
export function useRestaurantOverallScores(restaurantId: string | undefined) {
  return useQuery({
    queryKey: reviewKeys.overallFor(restaurantId),
    enabled: !!restaurantId,
    queryFn: async (): Promise<number[]> => {
      const rows = await fetchAllPages(async (from, to) => {
        const { data, error } = await supabase
          .from('reviews')
          .select('overall')
          .eq('restaurant_id', restaurantId!)
          .order('id')
          .range(from, to);
        if (error) throw error;
        return data;
      });
      return rows.map((r) => r.overall);
    },
  });
}

export function useRestaurantReviews(restaurantId: string | undefined) {
  return useQuery({
    queryKey: reviewKeys.forRestaurant(restaurantId),
    enabled: !!restaurantId,
    queryFn: async (): Promise<ReviewWithAuthor[]> => {
      const { data, error } = await supabase
        .from('reviews')
        .select('*, author:profiles(username, avatar_url, avatar_choice)')
        .eq('restaurant_id', restaurantId!)
        .order('created_at', { ascending: false })
        .limit(RESTAURANT_REVIEWS_LIMIT);
      if (error) throw error;
      return data;
    },
  });
}

export function useCreateReview() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  return useMutation({
    mutationFn: async (values: ReviewValues): Promise<Review> => {
      const userId = session?.user.id;
      if (!userId) throw new Error('Please sign in again.');
      // Photos first, so the review is saved with them in one go.
      const { paths, uploaded } = await uploadDraftPhotos(userId, values.photos);
      // user_id defaults to the signed-in user in the database.
      const { data, error } = await supabase
        .from('reviews')
        .insert({ restaurant_id: values.restaurantId, ...toRow(values), photo_paths: paths })
        .select('*')
        .single();
      if (error) {
        await deleteReviewPhotos(uploaded); // don't leave files behind for a review that wasn't saved
        throw new Error(reviewSaveErrorMessage(error));
      }
      return data;
    },
    onSuccess: () => invalidateAfterWrite(queryClient),
  });
}

/** Save an edit. `previousPhotos` are the review's stored photos before editing. */
export function useUpdateReview(id: string, previousPhotos: string[]) {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  return useMutation({
    mutationFn: async (values: ReviewValues): Promise<Review> => {
      const userId = session?.user.id;
      if (!userId) throw new Error('Please sign in again.');
      const { paths, uploaded } = await uploadDraftPhotos(userId, values.photos);
      const { data, error } = await supabase
        .from('reviews')
        .update({ ...toRow(values), photo_paths: paths })
        .eq('id', id)
        .select('*')
        .single();
      if (error) {
        await deleteReviewPhotos(uploaded);
        throw new Error(reviewSaveErrorMessage(error));
      }
      // Only now that the review no longer points at them, delete the photos that were removed.
      await deleteReviewPhotos(removedPhotoPaths(previousPhotos, paths));
      return data;
    },
    onSuccess: () => invalidateAfterWrite(queryClient),
  });
}

export function useDeleteReview(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      // Returning the deleted row gives us its photos to clean up.
      const { data, error } = await supabase.from('reviews').delete().eq('id', id).select('photo_paths');
      if (error) throw new Error(reviewSaveErrorMessage(error));
      if (!data?.length) throw new Error('That review no longer exists, or isn’t yours.');
      await deleteReviewPhotos(data[0].photo_paths);
    },
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: reviewKeys.byId(id) });
      invalidateAfterWrite(queryClient);
    },
  });
}
