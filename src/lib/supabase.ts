// Must run before the client is created: it gives PKCE sign-in secure randomness and SHA-256.
import '@/lib/webCrypto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import type { Database } from '@/types/db';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

/** False until EXPO_PUBLIC_SUPABASE_URL / ANON_KEY are set in .env.local. */
export const isSupabaseConfigured = url.startsWith('https://') && anonKey.length > 0;
export const supabaseUrl = url;
export const supabaseAnonKey = anonKey;

/** False when running outside an app or browser (e.g. while bundling in Node). */
const hasStorage = Platform.OS !== 'web' || typeof window !== 'undefined';

export const supabase = createClient<Database>(
  // A placeholder keeps the app bootable before keys are added; no requests are made then.
  isSupabaseConfigured ? url : 'https://not-configured.supabase.co',
  isSupabaseConfigured ? anonKey : 'not-configured',
  {
    auth: {
      // Only where storage exists: build tools load this file in Node, where there's no window or AsyncStorage.
      ...(hasStorage ? { storage: AsyncStorage } : {}),
      autoRefreshToken: hasStorage,
      persistSession: hasStorage,
      detectSessionInUrl: false,
      flowType: 'pkce',
    },
  },
);

// Refresh the session only while the app is in the foreground (Supabase's recommended RN setup).
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
