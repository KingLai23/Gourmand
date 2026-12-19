import Constants from 'expo-constants';
import { Stack, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useMyProfile } from '@/api/profiles';
import { AccentPreview } from '@/components/AccentPreview';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { SnowCaps, Snowfall } from '@/components/Christmas';
import { ColorSwatch } from '@/components/ColorSwatch';
import { ScoreLegend } from '@/components/ScoreLegend';
import { Screen } from '@/components/Screen';
import { Section } from '@/components/Section';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Toggle } from '@/components/Toggle';
import { useDialog } from '@/hooks/useDialog';
import { useAuth } from '@/lib/auth';
import { useTheme, type ThemePreference } from '@/theme/ThemeProvider';
import { DEFAULT_ACCENT, accentPresets, fonts, radius, spacing } from '@/theme/tokens';
import { deepen } from '@/utils/color';

const appearanceOptions: { value: ThemePreference; label: string; icon: 'contrast' | 'sunny' | 'moon' }[] = [
  { value: 'system', label: 'System', icon: 'contrast' },
  { value: 'light', label: 'Light', icon: 'sunny' },
  { value: 'dark', label: 'Dark', icon: 'moon' },
];

const SWATCHES_PER_ROW = 6;
const defaultName = accentPresets.find((p) => p.hex === DEFAULT_ACCENT)?.name ?? 'the default';

/**
 * Settings, opened from the gear on the You tab, or beside Sign in at the top of Home and
 * Restaurants without an account (2026-12-18). Appearance and accent are kept on the phone, so they
 * work either way; without an account, Account has Sign in, which opens the sign-in screen.
 */
export default function SettingsScreen() {
  const { colors, preference, setPreference, accent, setAccent, christmas, setChristmas } = useTheme();
  const preset = accentPresets.find((p) => p.hex === accent);
  const { session, signOut } = useAuth();
  const { data: profile } = useMyProfile();
  const [signingOut, setSigningOut] = useState(false);
  const { width } = useWindowDimensions();
  // Six swatches across the content width, with small gaps between them.
  const gridWidth = Math.min(width, 600) - spacing.lg * 2;
  const swatchWidth = Math.floor((gridWidth - spacing.xs * (SWATCHES_PER_ROW - 1)) / SWATCHES_PER_ROW);
  const version = Constants.expoConfig?.version;
  // "Settings" moves into the top bar once the big title has scrolled under it.
  const [introY, setIntroY] = useState(0);
  const [titleEnd, setTitleEnd] = useState<number | null>(null);
  const [showTitle, setShowTitle] = useState(false);
  const onScrollY = (y: number) => {
    const past = titleEnd != null && y > introY + titleEnd;
    if (past !== showTitle) setShowTitle(past);
  };

  const [dialog, showDialog] = useDialog();
  const confirmSignOut = () =>
    showDialog({
      title: 'Sign out of Gourmand?',
      message: 'Your reviews stay saved. Sign in again with Google any time.',
      cancelLabel: 'Cancel',
      confirmLabel: 'Sign out',
      destructive: true,
      onConfirm: async () => {
        setSigningOut(true);
        try {
          await signOut(); // the route guard then shows the sign-in screen
        } finally {
          setSigningOut(false);
        }
      },
    });

  return (
    // Under the stack header, so only the bottom edge needs the safe area.
    <Screen scroll edges={['bottom']} contentStyle={styles.content} onScrollY={onScrollY} overlay={<Snowfall />}>
      <Stack.Screen options={{ title: showTitle ? 'Settings' : '' }} />
      <View style={styles.intro} onLayout={(e) => setIntroY(e.nativeEvent.layout.y)}>
        <AppText
          variant="title"
          accessibilityRole="header"
          onLayout={(e) => setTitleEnd(e.nativeEvent.layout.y + e.nativeEvent.layout.height)}>
          Settings
        </AppText>
        <AppText color="textSecondary">Make it taste like you.</AppText>
      </View>

      <Section title="Appearance">
        <SegmentedControl options={appearanceOptions} value={preference} onChange={setPreference} />
        {/* Just the name and a snowflake (user request 2026-12-18). The whole row flips it. */}
        <Pressable
          onPress={() => setChristmas(!christmas)}
          accessibilityRole="switch"
          accessibilityLabel="Christmas theme"
          accessibilityState={{ checked: christmas }}
          style={({ pressed }) => [
            styles.toggleRow,
            { backgroundColor: pressed ? colors.surfaceRaised : colors.surface, borderColor: colors.border },
          ]}>
          <View style={[styles.toggleIcon, { backgroundColor: colors.surfaceRaised }]}>
            <Ionicons name="snow" size={18} color={colors.accentText} />
          </View>
          <AppText variant="subheading" style={styles.flex}>
            Christmas theme
          </AppText>
          <Toggle value={christmas} />
          {/* Snowy even when off, as a sneak peek of the theme (user request 2026-12-18). */}
          <SnowCaps right always />
        </Pressable>
      </Section>

      <Section
        title="Accent color"
        action={
          accent === DEFAULT_ACCENT
            ? undefined
            : {
                label: 'Reset',
                accessibilityLabel: `Reset accent color to ${defaultName}`,
                onPress: () => setAccent(DEFAULT_ACCENT),
              }
        }>
        <View style={[styles.card, styles.current, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={[styles.currentDot, { backgroundColor: accent, borderBottomColor: deepen(accent, 0.25) }]} />
          <View style={styles.flex}>
            <AppText style={styles.currentName}>{preset?.name ?? 'Your own mix'}</AppText>
            <AppText variant="caption" color="textSecondary" style={styles.hex}>
              {accent}
            </AppText>
          </View>
          {accent === DEFAULT_ACCENT && (
            <View style={[styles.tag, { backgroundColor: colors.surfaceRaised }]}>
              <AppText variant="overline" color="textSecondary">
                Default
              </AppText>
            </View>
          )}
        </View>

        <View accessibilityRole="radiogroup" style={styles.grid}>
          {accentPresets.map((p) => (
            <ColorSwatch
              key={p.hex}
              hex={p.hex}
              name={p.name}
              width={swatchWidth}
              selected={p.hex === accent}
              onPress={() => setAccent(p.hex)}
            />
          ))}
        </View>

        {/* Any color: opens the color wheel. Shows the custom color when one is active. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mix your own: open the color wheel"
          onPress={() => router.push('/accent-picker')}
          style={({ pressed }) => [
            styles.mix,
            { borderColor: colors.border, backgroundColor: pressed ? colors.surfaceRaised : 'transparent' },
          ]}>
          <View style={[styles.mixIcon, { backgroundColor: preset ? colors.surfaceRaised : accent }]}>
            <Ionicons name="color-palette" size={20} color={preset ? colors.accentText : colors.onAccent} />
          </View>
          <View style={styles.flex}>
            <AppText variant="label">Mix your own</AppText>
            <AppText variant="caption" color="textSecondary">
              Tap the palette for any color you like.
            </AppText>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>

        <AccentPreview />
      </Section>

      <Section title="Score colors">
        <AppText color="textSecondary">
          These stay put, whatever your accent: an 8.5 always looks like an 8.5.
        </AppText>
        <ScoreLegend />
      </Section>

      <Section title="Account">
        {!session ? (
          <View style={[styles.card, styles.account, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <AppText color="textSecondary">
              You’re looking around without an account. Sign in to rate places, follow people whose taste you
              trust and keep a watchlist.
            </AppText>
            {/* Every Sign in opens the sign-in screen (user request 2026-12-18). */}
            <Button label="Sign in" icon="person-circle-outline" onPress={() => router.push('/sign-in')} />
          </View>
        ) : (
          <View style={[styles.card, styles.account, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {session.user.email && (
              <View style={styles.signedIn}>
                <Avatar
                  uri={profile?.avatar_url}
                  choice={profile?.avatar_choice}
                  name={profile?.username ?? session.user.email}
                  size={48}
                />
                <View style={styles.flex}>
                  <AppText variant="caption" color="textSecondary">
                    Signed in as
                  </AppText>
                  <AppText style={styles.email} numberOfLines={1}>
                    {session.user.email}
                  </AppText>
                </View>
              </View>
            )}
            <Button
              label="Sign out"
              icon="log-out-outline"
              variant="quietDanger"
              loading={signingOut}
              onPress={confirmSignOut}
            />
          </View>
        )}
      </Section>

      {/* The version sits down here, out of the title's way. */}
      <AppText variant="caption" color="textMuted" style={styles.footer}>
        gourmand. — made with extra garlic sauce{version ? ` · v${version}` : ''}
      </AppText>
      {dialog}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.xl + 4 },
  intro: { gap: spacing.xs, marginBottom: -spacing.sm },
  flex: { flex: 1 },
  card: { borderRadius: radius.xl, borderWidth: 1, padding: spacing.lg },
  current: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  currentDot: { width: 44, height: 44, borderRadius: radius.pill, borderBottomWidth: 4 },
  currentName: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 22 },
  hex: { fontVariant: ['tabular-nums'] },
  tag: { paddingHorizontal: spacing.md, paddingVertical: 5, borderRadius: radius.pill },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.xs, rowGap: spacing.md },
  mix: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 60,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  toggleIcon: { width: 36, height: 36, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  mixIcon: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  account: { gap: spacing.lg },
  signedIn: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  email: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 21 },
  footer: { textAlign: 'center' },
});
