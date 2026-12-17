import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Bone, Pulse } from '@/components/Skeleton';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

type Person = { username: string; avatar_url: string | null; avatar_choice: string | null };

type Props = {
  /** Who it is; undefined while loading, which shows grey stand-ins. */
  person: Person | undefined;
  /** When they joined (`created_at`); empty while unknown, which keeps the pill's place. */
  joined?: string;
  /** Your own profile: the name with its edit button, in place of the plain name. */
  name?: ReactNode;
  /** Your own profile: tapping the picture opens the picker. */
  onEditPicture?: () => void;
  /** Under the name, such as the friend button. */
  action?: ReactNode;
};

const PICTURE = 64;

/**
 * The top of a profile, the same on You and on other people's: the picture in a ring, the name,
 * "Regular since", and an action. Your own picture has a dashed accent ring and a pencil badge.
 */
export function ProfileHeader({ person, joined, name, onEditPicture, action }: Props) {
  const { colors } = useTheme();

  if (!person) {
    return (
      <Pulse label="Loading profile" style={styles.header}>
        <View style={[styles.ring, { borderColor: 'transparent' }]}>
          <Bone width={PICTURE} height={PICTURE} round={PICTURE / 2} />
        </View>
        <View style={styles.identity}>
          <Bone width="55%" height={22} />
          <Bone width={150} height={24} round={radius.pill} />
        </View>
      </Pulse>
    );
  }

  const picture = <Avatar uri={person.avatar_url} choice={person.avatar_choice} name={person.username} size={PICTURE} />;
  const since = joined
    ? new Date(joined).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
    : null;

  return (
    <View style={styles.header}>
      {onEditPicture ? (
        <Pressable
          onPress={onEditPicture}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel="Change your picture"
          style={({ pressed }) => [
            styles.ring,
            styles.dashed,
            { borderColor: colors.accentText },
            pressed && styles.pressed,
          ]}>
          {picture}
          <View style={[styles.badge, { backgroundColor: colors.text, borderColor: colors.background }]}>
            <Ionicons name="pencil" size={11} color={colors.background} />
          </View>
        </Pressable>
      ) : (
        <View style={[styles.ring, { borderColor: colors.border }]}>{picture}</View>
      )}

      <View style={styles.identity}>
        {name ?? (
          <AppText
            style={styles.name}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
            accessibilityRole="header">
            {person.username}
          </AppText>
        )}
        {/* Until the date is known, an empty pill holds its place so nothing moves. */}
        <View style={[styles.since, { backgroundColor: colors.surfaceRaised }, !since && styles.sinceEmpty]}>
          {since && (
            <>
              <Ionicons name="calendar-clear-outline" size={13} color={colors.textSecondary} />
              <AppText variant="caption" style={styles.sinceText}>
                Regular since {since}
              </AppText>
            </>
          )}
        </View>
        {action ? <View style={styles.action}>{action}</View> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md + 2 },
  ring: { padding: 4, borderRadius: radius.pill, borderWidth: 2 },
  dashed: { borderStyle: 'dashed' },
  pressed: { opacity: 0.7 },
  badge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 26,
    height: 26,
    borderRadius: radius.pill,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identity: { flex: 1, gap: spacing.xs + 2 },
  name: { fontFamily: fonts.bold, fontSize: 21, lineHeight: 27, letterSpacing: -0.2 },
  since: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    minHeight: 24,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  sinceEmpty: { width: 150 },
  sinceText: { fontFamily: fonts.medium },
  action: { alignSelf: 'flex-start', marginTop: 2 },
});
