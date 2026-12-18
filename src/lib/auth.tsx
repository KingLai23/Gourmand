import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { resetRestaurantFilters } from '@/hooks/useRestaurantFilters';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { chooseAuthRedirectUrl, readAuthRedirect, redirectUsesIpAddress } from '@/utils/authUrl';

// Closes the auth popup on web; does nothing on iOS/Android.
WebBrowser.maybeCompleteAuthSession();

/**
 * Where Supabase sends the user after Google sign-in. It must match the dashboard's allowed redirect URLs:
 * Expo Go in tunnel mode: exps://<tunnel>.on.expo.app/--/auth/callback (allow list: exps://**);
 * standalone builds: foodhallto://auth/callback (foodhallto://**). See chooseAuthRedirectUrl for why
 * the tunnel host comes from the manifest.
 */
export function getAuthRedirectUrl(): string {
  // expoGoConfig is only filled in when running in Expo Go from a dev server; installed builds have none.
  const fromDevServer = Constants.expoGoConfig != null;
  const url = chooseAuthRedirectUrl(
    Linking.createURL('auth/callback'),
    tunnelHostCandidates(),
    'auth/callback',
    fromDevServer,
  );
  // Expo Go can reach the dev server over Wi-Fi even in tunnel mode, and then every address it knows is
  // an IP. On iOS the sign-in sheet hands back any URL with the return address's scheme without opening
  // it, so the app's own scheme (already allowed in Supabase) works even inside Expo Go.
  const scheme = Constants.expoConfig?.scheme;
  if (redirectUsesIpAddress(url) && Platform.OS === 'ios' && typeof scheme === 'string') {
    return `${scheme}://auth/callback`;
  }
  return url;
}

/** Every place Expo Go records the dev server's address; in tunnel mode at least one should be the tunnel. */
function tunnelHostCandidates(): (string | null | undefined)[] {
  const manifest = Constants.manifest2 as { launchAsset?: { url?: string } } | null;
  return [Constants.expoConfig?.hostUri, Constants.expoGoConfig?.debuggerHost, manifest?.launchAsset?.url];
}

// A sign-in code can be delivered twice on Android: as the browser result and as a deep link
// to /auth/callback. Each code can only be exchanged once, so share one exchange per code.
const exchanges = new Map<string, Promise<void>>();

export function exchangeAuthCode(code: string): Promise<void> {
  let pending = exchanges.get(code);
  if (!pending) {
    pending = supabase.auth.exchangeCodeForSession(code).then(({ error }) => {
      if (error) throw error;
    });
    exchanges.set(code, pending);
  }
  return pending;
}

/** Finish sign-in from the URL Supabase redirected to. */
export async function completeSignInFromUrl(url: string): Promise<void> {
  const result = readAuthRedirect(url);
  if (result.kind === 'error') throw new Error(result.message);
  if (result.kind === 'none') throw new Error('Sign-in did not return a code. Please try again.');
  await exchangeAuthCode(result.code);
}

export type SignInOutcome = 'signed-in' | 'cancelled';

async function signInWithGoogle(): Promise<SignInOutcome> {
  const redirectTo = getAuthRedirectUrl();
  if (redirectUsesIpAddress(redirectTo)) {
    // Supabase refuses to redirect to IP addresses, so the user would end up on a dead
    // localhost page after choosing their Google account. Say so before opening the browser.
    throw new Error(
      `Google sign-in needs the dev server to run in tunnel mode. Stop it and run "npm run start:tunnel", then reopen the app from the new QR code. (Return address: ${redirectTo}. Checked: ${tunnelHostCandidates()
        .map((c) => c ?? 'none')
        .join(', ')})`,
    );
  }
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      skipBrowserRedirect: true, // we open the browser ourselves below
      queryParams: { prompt: 'select_account' }, // always let the user pick which Google account
    },
  });
  if (error) throw error;

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type === 'success') {
    await completeSignInFromUrl(result.url);
    return 'signed-in';
  }
  // 'cancel' / 'dismiss': the user closed the browser. On Android the redirect may still arrive as a
  // deep link, in which case the /auth/callback screen finishes sign-in.
  return 'cancelled';
}

type AuthContextValue = {
  session: Session | null;
  /**
   * Looking around without an account (user request 2026-12-18): they chose "Continue without an
   * account" and haven't signed in since. Remembered on the phone, so the app reopens on Home.
   */
  guest: boolean;
  /** True until the saved session (if any) and the guest choice have been loaded from storage. */
  loading: boolean;
  signInWithGoogle: () => Promise<SignInOutcome>;
  /** "Continue without an account": into the app, signed out. */
  continueAsGuest: () => void;
  signOut: () => Promise<void>;
};

const GUEST_KEY = 'gourmand.guest';

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [sessionLoading, setSessionLoading] = useState(isSupabaseConfigured);
  const [guestChoice, setGuestChoice] = useState(false);
  const [guestLoading, setGuestLoading] = useState(true);
  const loading = sessionLoading || guestLoading;

  useEffect(() => {
    AsyncStorage.getItem(GUEST_KEY)
      .then((v) => setGuestChoice(v === '1'))
      .catch(() => {})
      .finally(() => setGuestLoading(false));
  }, []);

  const setGuest = useCallback((on: boolean) => {
    setGuestChoice(on);
    (on ? AsyncStorage.setItem(GUEST_KEY, '1') : AsyncStorage.removeItem(GUEST_KEY)).catch(() => {});
  }, []);

  // Don't show the previous user's data or filters to the next one.
  const forgetPreviousUser = useCallback(() => {
    queryClient.clear();
    resetRestaurantFilters();
  }, [queryClient]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    supabase.auth
      .getSession()
      .then(({ data }) => setSession(data.session))
      .finally(() => setSessionLoading(false));

    const { data } = supabase.auth.onAuthStateChange((event, newSession) => {
      setSession(newSession);
      // Signing in ends looking around: signing out later goes back to the sign-in screen.
      if (newSession) setGuest(false);
      // Also covers a session that ends without signOut(), e.g. when it can no longer be refreshed.
      if (event === 'SIGNED_OUT') forgetPreviousUser();
    });
    return () => data.subscription.unsubscribe();
  }, [forgetPreviousUser, setGuest]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      guest: !session && guestChoice,
      loading,
      signInWithGoogle,
      continueAsGuest: () => setGuest(true),
      signOut: async () => {
        await supabase.auth.signOut();
        setGuest(false);
        forgetPreviousUser();
      },
    }),
    [session, guestChoice, loading, forgetPreviousUser, setGuest],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
