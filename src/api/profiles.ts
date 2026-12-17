import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { RARELY_CHANGES } from '@/api/staleTimes';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { Profile } from '@/types/models';
import type { AvatarChoice } from '@/utils/avatars';
import { findCachedProfile } from '@/utils/cachedProfile';
import { usernameSchema } from '@/utils/validation';

export const profileKeys = {
  all: ['profile'] as const,
  me: (userId: string | undefined) => ['profile', userId] as const,
};

/** The signed-in user's profile (created by the database on first sign-in). */
export function useMyProfile() {
  const { session } = useAuth();
  return useProfile(session?.user.id);
}

/**
 * Anyone's profile. With `placeholderFromCache`, the name and picture show at once from the follows
 * list, a search or a review card while the profile loads. `created_at` is empty until then (check
 * `isPlaceholderData`), so only screens that handle that should ask for it.
 */
export function useProfile(userId: string | undefined, options?: { placeholderFromCache?: boolean }) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: profileKeys.me(userId),
    enabled: !!userId,
    staleTime: RARELY_CHANGES,
    placeholderData: (): Profile | undefined => {
      if (!options?.placeholderFromCache || !userId) return undefined;
      for (const [, data] of queryClient.getQueriesData({})) {
        const found = findCachedProfile(data, userId);
        if (found) return { ...found, created_at: '' };
      }
      return undefined;
    },
    queryFn: async (): Promise<Profile | null> => {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', userId!).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

/** Turn database errors from a username change into messages people can act on. */
export function usernameSaveErrorMessage(error: { code?: string; message?: string }): string {
  switch (error.code) {
    case '23505': // unique_violation on lower(username)
      return 'That username is taken. Try another.';
    case '23514': // username_format check
      return 'Only letters, numbers, "_" and "." (3–20 characters).';
    default:
      return error.message || 'Could not save your username. Please try again.';
  }
}

/** Change the signed-in user's username. Usernames are unique ignoring case. */
export function useUpdateUsername() {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const userId = session?.user.id;

  return useMutation({
    mutationFn: async (input: string): Promise<Profile> => {
      if (!userId) throw new Error('You need to be signed in.');
      const username = usernameSchema.parse(input);
      const { data, error } = await supabase
        .from('profiles')
        .update({ username })
        .eq('id', userId)
        .select('*')
        .single();
      if (error) throw new Error(usernameSaveErrorMessage(error));
      return data;
    },
    onSuccess: (profile) => {
      queryClient.setQueryData(profileKeys.me(userId), profile);
      // Reviews show the author's username, so anything holding reviews needs fresh data.
      queryClient.invalidateQueries({ queryKey: ['reviews'] });
    },
  });
}

/**
 * Pick one of Gourmand's own pictures (an `AvatarChoice` name), or null to go back to the Google
 * photo. The database accepts only the names in its list, so no picture can be uploaded.
 */
export function useUpdateAvatarChoice() {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const userId = session?.user.id;

  return useMutation({
    mutationFn: async (choice: AvatarChoice | null): Promise<Profile> => {
      if (!userId) throw new Error('You need to be signed in.');
      const { data, error } = await supabase
        .from('profiles')
        .update({ avatar_choice: choice })
        .eq('id', userId)
        .select('*')
        .single();
      if (error) throw new Error('Couldn’t save your picture. Please try again.');
      return data;
    },
    onSuccess: (profile) => {
      queryClient.setQueryData(profileKeys.me(userId), profile);
      // Review cards show the author's picture, so anything holding reviews needs fresh data.
      queryClient.invalidateQueries({ queryKey: ['reviews'] });
    },
  });
}
