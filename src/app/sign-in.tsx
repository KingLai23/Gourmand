import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Wordmark } from '@/components/Wordmark';
import { useAuth } from '@/lib/auth';
import { isSupabaseConfigured } from '@/lib/supabase';
import { spacing } from '@/theme/tokens';

export default function SignInScreen() {
  const { signInWithGoogle, guest, continueAsGuest } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onPress = async () => {
    setBusy(true);
    setError(null);
    try {
      // On success the session updates and the route guard moves us to the tabs.
      await signInWithGoogle();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sign-in failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  // "Continue without an account": a guest who came here from Sign in goes back where they were;
  // anyone else starts looking around from Home, once the guards let them into the tabs.
  const [lookingAround, setLookingAround] = useState(false);
  const lookAround = () => {
    if (guest && router.canGoBack()) {
      router.back();
      return;
    }
    continueAsGuest();
    setLookingAround(true);
  };
  if (lookingAround && guest) return <Redirect href="/" />;

  return (
    <Screen edges={['top', 'bottom']} contentStyle={styles.content}>
      <View style={styles.hero}>
        <Wordmark size={44} />
        <AppText color="textSecondary" style={styles.center}>
          Fattu Gattu Mattu
        </AppText>
      </View>

      <Button
        label="Continue with Google"
        icon="logo-google"
        loading={busy}
        disabled={!isSupabaseConfigured}
        onPress={onPress}
      />

      {/* Plain text under the button (user request 2026-12-18), 44 tall to tap. */}
      <Pressable
        onPress={lookAround}
        disabled={busy}
        accessibilityRole="button"
        accessibilityHint="Look at reviews and restaurants without signing in"
        style={({ pressed }) => [styles.lookAround, pressed && styles.pressed]}>
        <AppText variant="label" color="textSecondary">
          Continue without an account
        </AppText>
      </Pressable>

      {error && (
        <AppText variant="caption" color="danger" style={styles.center} accessibilityRole="alert">
          {error}
        </AppText>
      )}
      {!isSupabaseConfigured && (
        <AppText variant="caption" color="textMuted" style={styles.center}>
          Supabase isn&apos;t configured yet. Add your keys to .env.local.
        </AppText>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { justifyContent: 'center' },
  hero: { alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xl },
  center: { textAlign: 'center' },
  lookAround: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.md },
  pressed: { opacity: 0.6 },
});
