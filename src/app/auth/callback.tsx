import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { exchangeAuthCode, useAuth } from '@/lib/auth';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

/**
 * Landing route for the OAuth deep link (exp://…/--/auth/callback or foodhallto://auth/callback).
 * Usually the in-app browser hands the URL straight to signInWithGoogle(), but on Android the link
 * can open this screen instead, so finish sign-in here too. Exchanges are shared, so it's never done twice.
 */
export default function AuthCallbackScreen() {
  const { colors } = useTheme();
  const { session } = useAuth();
  const params = useLocalSearchParams<{ code?: string; error?: string; error_description?: string }>();
  const [error, setError] = useState<string | null>(
    params.error_description ?? params.error ?? null,
  );

  useEffect(() => {
    if (session) {
      router.replace('/');
      return;
    }
    if (error) return;
    if (!params.code) {
      router.replace('/sign-in');
      return;
    }
    exchangeAuthCode(params.code).catch((e: unknown) =>
      setError(e instanceof Error ? e.message : 'Sign-in failed.'),
    );
    // Once the exchange succeeds, `session` changes and the first branch navigates home.
  }, [session, error, params.code]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {error ? (
        <>
          <AppText variant="heading">Couldn&apos;t sign in</AppText>
          <AppText color="textSecondary" style={styles.center}>
            {error}
          </AppText>
          <Button label="Back to sign-in" onPress={() => router.replace('/sign-in')} />
        </>
      ) : (
        <ActivityIndicator color={colors.accentText} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl },
  center: { textAlign: 'center' },
});
