import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { useAuth } from '@/lib/auth';
import { isSupabaseConfigured } from '@/lib/supabase';
import { spacing } from '@/theme/tokens';

export default function SignInScreen() {
  const { signInWithGoogle } = useAuth();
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

  return (
    <Screen edges={['top', 'bottom']} contentStyle={styles.content}>
      <View style={styles.hero}>
        <AppText variant="wordmark" style={styles.wordmark} accessibilityRole="header">
          Gourmand
        </AppText>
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
  wordmark: { fontSize: 36, lineHeight: 44 },
});
