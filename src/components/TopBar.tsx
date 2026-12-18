import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { Button } from '@/components/Button';
import { Wordmark } from '@/components/Wordmark';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

/**
 * The wordmark at the top of a tab, with an optional control on the right. Without an account the
 * right holds Settings and Sign in instead (user request 2026-12-18): the tab bar is only Home and
 * Restaurants then, so this is where both live.
 */
export function TopBar({ trailing }: { trailing?: ReactNode }) {
  const { guest } = useAuth();
  return (
    <View style={styles.bar}>
      <Wordmark />
      {guest ? <GuestActions /> : trailing}
    </View>
  );
}

function GuestActions() {
  return (
    <View style={styles.actions}>
      <SettingsButton />
      <Button label="Sign in" icon="person-circle-outline" compact onPress={() => router.push('/sign-in')} />
    </View>
  );
}

/** The round gear that opens Settings: on You, and beside a guest's Sign in. */
export function SettingsButton() {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => router.push('/settings')}
      // 40 round; the slop takes it to 44 or more.
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel="Settings"
      style={({ pressed }) => [
        styles.settings,
        { backgroundColor: pressed ? colors.surfaceRaised : colors.surface, borderColor: colors.border },
      ]}>
      <Ionicons name="settings-outline" size={19} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  settings: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
