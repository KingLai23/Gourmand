import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ColorSwatch } from '@/components/ColorSwatch';
import { Screen } from '@/components/Screen';
import { Section } from '@/components/Section';
import { SegmentedControl } from '@/components/SegmentedControl';
import { useAuth } from '@/lib/auth';
import { useTheme, type ThemePreference } from '@/theme/ThemeProvider';
import { DEFAULT_ACCENT, accentPresets, radius, spacing } from '@/theme/tokens';

const appearanceOptions: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export default function SettingsScreen() {
  const { colors, preference, setPreference, accent, setAccent } = useTheme();
  const isPreset = accentPresets.some((p) => p.hex === accent);
  const { session, signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  const confirmSignOut = () =>
    Alert.alert('Sign out of Gourmand?', 'Your reviews stay saved. Sign in again with Google any time.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          setSigningOut(true);
          try {
            await signOut(); // the route guard then shows the sign-in screen
          } finally {
            setSigningOut(false);
          }
        },
      },
    ]);

  return (
    <Screen scroll contentStyle={styles.content}>
      <AppText variant="title" accessibilityRole="header">
        Settings
      </AppText>

      <Section title="Appearance">
        <SegmentedControl options={appearanceOptions} value={preference} onChange={setPreference} />
      </Section>

      <Section
        title="Accent color"
        action={
          accent === DEFAULT_ACCENT
            ? undefined
            : {
                label: 'Reset',
                accessibilityLabel: 'Reset accent color to Sand',
                onPress: () => setAccent(DEFAULT_ACCENT),
              }
        }>
        <View style={[styles.current, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={[styles.currentDot, { backgroundColor: accent }]} />
          <View style={styles.flex}>
            <AppText variant="label">{accentPresets.find((p) => p.hex === accent)?.name ?? 'Custom'}</AppText>
            <AppText variant="caption" color="textSecondary">
              {accent}
            </AppText>
          </View>
        </View>

        <View accessibilityRole="radiogroup" style={styles.grid}>
          {accentPresets.map((p) => (
            <ColorSwatch
              key={p.hex}
              hex={p.hex}
              name={p.name}
              selected={p.hex === accent}
              onPress={() => setAccent(p.hex)}
            />
          ))}
          {/* Custom color: opens the color wheel. Shows the custom color when one is active. */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Custom color: open the color wheel"
            onPress={() => router.push('/accent-picker')}
            style={({ pressed }) => [
              styles.customSwatch,
              {
                backgroundColor: isPreset ? colors.surface : accent,
                borderColor: isPreset ? colors.border : colors.text,
                opacity: pressed ? 0.8 : 1,
              },
            ]}>
            <Ionicons
              name="color-palette-outline"
              size={22}
              color={isPreset ? colors.text : colors.onAccent}
            />
          </Pressable>
        </View>

        <AppText variant="caption" color="textSecondary">
          Tap the palette for any color you like.
        </AppText>
      </Section>

      <Section title="Account">
        {session?.user.email && (
          <AppText color="textSecondary" numberOfLines={1}>
            Signed in as {session.user.email}
          </AppText>
        )}
        <Button
          label="Sign out"
          icon="log-out-outline"
          variant="secondary"
          loading={signingOut}
          onPress={confirmSignOut}
        />
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.xl },
  flex: { flex: 1 },
  current: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  currentDot: { width: 32, height: 32, borderRadius: radius.pill },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  customSwatch: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
