// One import per weight, so only the fonts the app uses end up in the bundle.
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium';
import { DMSans_600SemiBold } from '@expo-google-fonts/dm-sans/600SemiBold';
import { DMSans_700Bold } from '@expo-google-fonts/dm-sans/700Bold';
import { Fraunces_800ExtraBold_Italic } from '@expo-google-fonts/fraunces/800ExtraBold_Italic';
import { Roboto_400Regular } from '@expo-google-fonts/roboto/400Regular';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, type Theme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo } from 'react';

import { LoadingScreen } from '@/components/LoadingScreen';
import { AuthProvider, useAuth } from '@/lib/auth';
import { AppThemeProvider, useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
});

export default function RootLayout() {
  // The fonts ship inside the app, so this takes a moment. Until then the native splash stays up,
  // so text never flashes in the system font. If a font fails to load, carry on with the fallback.
  const [fontsLoaded, fontError] = useFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
    Fraunces_800ExtraBold_Italic,
    Roboto_400Regular,
  });
  if (!fontsLoaded && !fontError) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AppThemeProvider>
          <ThemedNavigation />
        </AppThemeProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

function ThemedNavigation() {
  const { scheme, colors, ready } = useTheme();
  const { session, guest, loading: authLoading } = useAuth();
  const signedIn = session !== null;

  // Hand over from the native splash to our own dark LoadingScreen straight away, so the
  // loading screen looks the same in Expo Go and in standalone builds.
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  // Keep React Navigation's own chrome (headers, backgrounds) in step with our tokens.
  const navTheme = useMemo<Theme>(() => {
    const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.accentText,
        background: colors.background,
        card: colors.surface,
        text: colors.text,
        border: colors.border,
      },
    };
  }, [scheme, colors]);

  if (!ready || authLoading) return <LoadingScreen />;

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerTintColor: colors.text,
          headerBackButtonDisplayMode: 'minimal',
          headerTitleStyle: { fontFamily: fonts.semibold, fontSize: 17 },
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.background },
        }}>
        {/* Signed in, or looking around without an account (2026-12-18): the app. Otherwise any of
            these routes sends you to sign-in. */}
        <Stack.Protected guard={signedIn || guest} redirectTo="sign-in">
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="restaurant/[id]" options={{ title: '' }} />
          <Stack.Screen name="restaurant-map/[id]" options={{ title: '' }} />
          <Stack.Screen name="user/[id]" options={{ title: '' }} />
          <Stack.Screen name="settings" options={{ title: '' }} />
          {/* Regular modal sheets, like the review form. Fixed-height formSheets collapsed their
              full-height content to nothing, which left the color wheel blank. */}
          <Stack.Screen name="filters" options={{ title: 'Filters', presentation: 'modal' }} />
          <Stack.Screen
            name="accent-picker"
            options={{ title: 'Custom color', presentation: 'modal' }}
          />

          {/* Only with an account: a guest who reaches one (a link) is sent to sign in. */}
          <Stack.Protected guard={signedIn} redirectTo="sign-in">
            <Stack.Screen name="find-people" options={{ title: 'Find people', presentation: 'modal' }} />
            <Stack.Screen
              name="watchlist/add"
              options={{ title: 'Add to watchlist', presentation: 'modal' }}
            />
            <Stack.Screen name="review/new" options={{ title: 'New review', presentation: 'modal' }} />
            <Stack.Screen
              name="review/[id]/edit"
              options={{ title: 'Edit review', presentation: 'modal' }}
            />
          </Stack.Protected>
        </Stack.Protected>

        {/* Signed out: the sign-in screen, first thing, or opened by a guest's Sign in button.
            Once signed in, it sends you to the tabs. */}
        <Stack.Protected guard={!signedIn} redirectTo="(tabs)">
          <Stack.Screen name="sign-in" options={{ headerShown: false, animation: 'fade' }} />
        </Stack.Protected>

        {/* Reachable either way: the OAuth redirect lands here mid-sign-in. */}
        <Stack.Screen name="auth/callback" options={{ headerShown: false }} />
      </Stack>
    </ThemeProvider>
  );
}
