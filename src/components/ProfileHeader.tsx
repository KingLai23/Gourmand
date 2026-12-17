import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Bone, Pulse } from '@/components/Skeleton';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

type Person = { username: string; avatar_url: string | null; avatar_choice: string | null };

type FollowList = 'followers' | 'following';

type Props = {
  /** Who it is; undefined while loading, which shows grey stand-ins. */
  person: Person | undefined;
  /** When they joined (`created_at`); empty while unknown, which keeps the pill's place. */
  joined?: string;
  /** Your own profile: the name with its edit button, in place of the plain name. */
  name?: ReactNode;
  /** Your own profile: tapping the picture opens the picker. */
  onEditPicture?: () => void;
  /** In the row under the header, after the action: more facts, as `ProfileTag`s ("Follows you"). */
  tags?: ReactNode;
  /** The row under the header, first: such as the follow button. */
  action?: ReactNode;
  /**
   * Follower and following counts, under the name (counts undefined while loading). With `onOpen`,
   * each count is a link to that list (your own profile; other people's lists are private).
   */
  follows?: {
    counts: { followers: number; following: number } | undefined;
    onOpen?: (list: FollowList) => void;
  };
};

const PICTURE = 64;

/**
 * The top of a profile, the same on You and on other people's: the picture in a ring, and beside it
 * the name and "Regular since", never taller than the picture (user request 2026-12-17). An action
 * and more facts get their own row underneath. Your own picture has a dashed accent ring and a
 * pencil badge.
 */
export function ProfileHeader({ person, joined, name, onEditPicture, tags, action, follows }: Props) {
  const { colors } = useTheme();

  if (!person) {
    return (
      <Pulse label="Loading profile" style={styles.header}>
        <View style={[styles.ring, { borderColor: 'transparent' }]}>
          <Bone width={PICTURE} height={PICTURE} round={PICTURE / 2} />
        </View>
        <View style={styles.identity}>
          <Bone width="55%" height={22} />
          <Bone width={140} height={13} />
          <Bone width={140} height={20} round={radius.pill} />
        </View>
      </Pulse>
    );
  }

  const picture = <Avatar uri={person.avatar_url} choice={person.avatar_choice} name={person.username} size={PICTURE} />;
  const since = joined
    ? new Date(joined).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
    : null;

  const header = (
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
        {follows && <FollowCountsLine counts={follows.counts} onOpen={follows.onOpen} />}
        {/* Until the date is known, an empty pill holds its place so nothing moves. */}
        {since ? (
          <ProfileTag icon="calendar-clear-outline" label={`Regular since ${since}`} style={styles.hug} />
        ) : (
          <View style={[styles.tag, styles.hug, styles.sinceEmpty, { backgroundColor: colors.surfaceRaised }]} />
        )}
      </View>
    </View>
  );

  if (!action && !tags) return header;
  return (
    <View style={styles.stack}>
      {header}
      <View style={styles.actions}>
        {action}
        {tags}
      </View>
    </View>
  );
}

/**
 * "12 followers · 8 following": the numbers in the text colour, the words quieter, so the numbers
 * read first. A dash stands in for a number while it loads, keeping the line's place.
 */
function FollowCountsLine({
  counts,
  onOpen,
}: {
  counts: { followers: number; following: number } | undefined;
  onOpen?: (list: FollowList) => void;
}) {
  const { colors } = useTheme();
  const part = (list: FollowList) => {
    const n = counts?.[list];
    const word = list === 'following' ? 'following' : n === 1 ? 'follower' : 'followers';
    const text = (
      <AppText color="textSecondary" numberOfLines={1} style={styles.countText}>
        <AppText style={[styles.countText, styles.number, { color: colors.text }]}>{n ?? '–'}</AppText> {word}
      </AppText>
    );
    if (!onOpen) return text;
    return (
      <Pressable
        onPress={() => onOpen(list)}
        // 17 tall on screen; 44 to touch. The slop reaches up only into the gap, clear of the name's
        // pencil on You, and down over the pill, which isn't a button.
        hitSlop={{ top: 6, bottom: 21, left: 4, right: 4 }}
        accessibilityRole="button"
        accessibilityLabel={`${n ?? 'Loading'} ${word}`}
        accessibilityHint={`Opens ${list === 'followers' ? 'your followers' : 'the people you follow'}`}
        style={({ pressed }) => pressed && styles.pressed}>
        {text}
      </Pressable>
    );
  };
  return (
    <View style={styles.counts} accessible={!onOpen} accessibilityLabel={!onOpen && counts ? `${counts.followers} ${counts.followers === 1 ? 'follower' : 'followers'}, ${counts.following} following` : undefined}>
      {part('followers')}
      <AppText color="textMuted" style={styles.countText} importantForAccessibility="no" accessibilityElementsHidden>
        ·
      </AppText>
      {part('following')}
    </View>
  );
}

/**
 * A fact about the person, in the header's row of facts: "Regular since Dec 2026", "Follows you".
 * `accent` draws the icon in the accent, for facts about the two of you.
 */
export function ProfileTag({
  icon,
  label,
  accent,
  style,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  accent?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.tag, { backgroundColor: colors.surfaceRaised }, style]}>
      <Ionicons name={icon} size={12} color={accent ? colors.accentText : colors.textSecondary} />
      <AppText style={styles.tagText}>
        {label}
      </AppText>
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
  // Name (27), counts (17) and the pill (20), 6 apart: 76, the ringed picture's height exactly
  // (user request 2026-12-17). Counts and pill are both metadata, so they share a smaller step.
  identity: { flex: 1, gap: 6 },
  counts: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  countText: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 17, includeFontPadding: false },
  number: { fontFamily: fonts.semibold, fontVariant: ['tabular-nums'] },
  // Android pads text lines by default; off here, so the column measures what the sizes say.
  name: { fontFamily: fonts.bold, fontSize: 21, lineHeight: 27, letterSpacing: -0.2, includeFontPadding: false },
  stack: { gap: spacing.md },
  // The button and the facts after it, centred on each other; facts wrap under it on narrow phones.
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 20,
    paddingHorizontal: 8,
    borderRadius: radius.pill,
  },
  // In the column beside the picture, the pill hugs its text instead of stretching.
  hug: { alignSelf: 'flex-start' },
  sinceEmpty: { width: 150 },
  tagText: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 14, includeFontPadding: false },
});
