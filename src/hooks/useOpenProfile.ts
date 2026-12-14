import { router } from 'expo-router';
import { useCallback } from 'react';

import { useAuth } from '@/lib/auth';

/** Open someone's profile. Your own opens the You tab instead. */
export function useOpenProfile() {
  const { session } = useAuth();
  const me = session?.user.id;
  return useCallback(
    (userId: string) => {
      if (userId === me) router.navigate('/profile');
      else router.push(`/user/${userId}`);
    },
    [me],
  );
}
