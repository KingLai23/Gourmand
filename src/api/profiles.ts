import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { Profile } from '@/types/models';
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

/** Anyone's profile. */
export function useProfile(userId: string | undefined) {
  return useQuery({
    queryKey: profileKeys.me(userId),
    enabled: !!userId,
    queryFn: async (): Promise<Profile> => {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', userId!).single();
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
