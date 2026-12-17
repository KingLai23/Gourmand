import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { RequestActions } from '@/components/FollowActions';
import { PersonRow } from '@/components/PersonRow';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import { formatAgo } from '@/utils/date';
import type { FollowPerson } from '@/utils/follows';
import { reviewersLine } from '@/utils/reviewers';

const FACES = 3;
const FACE = 32;

/** "Asked today", "Asked 3 days ago": when a request was sent. */
export function asked(since: string) {
  const ago = formatAgo(since);
  return `Asked ${ago === 'Today' || ago === 'Yesterday' ? ago.toLowerCase() : ago}`;
}

/**
 * Requests to follow you, folded by default into one row (user request 2026-12-17): the newest
 * askers' pictures, "maya and 3 others", the count and a chevron. Tapping it opens the requests,
 * each with Accept and ✕; tapping again folds them away. The tab bar's badge still says how many
 * are waiting, so folding hides nothing you'd miss.
 */
export function FollowRequests({
  requests,
  onOpenProfile,
}: {
  /** Newest first. */
  requests: FollowPerson[];
  onOpenProfile: (person: FollowPerson) => void;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const names = reviewersLine(false, requests.map((p) => p.username));
  const count = requests.length;

  return (
    <View style={styles.block}>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityLabel={`${count} follow ${count === 1 ? 'request' : 'requests'}, from ${names}`}
        accessibilityState={{ expanded: open }}
        accessibilityHint={open ? 'Hides the requests' : 'Shows the requests, to accept or decline'}
        style={({ pressed }) => [
          styles.summary,
          { backgroundColor: pressed ? colors.surfaceRaised : colors.surface, borderColor: colors.border },
        ]}>
        <View style={styles.faces}>
          {requests.slice(0, FACES).map((p, i) => (
            <View
              key={p.id}
              style={[styles.face, i > 0 && styles.overlap, { borderColor: colors.surface, zIndex: FACES - i }]}>
              <Avatar uri={p.avatar_url} choice={p.avatar_choice} name={p.username} size={FACE} />
            </View>
          ))}
        </View>
        <View style={styles.text}>
          <AppText variant="subheading" accessibilityRole="header">
            Follow requests
          </AppText>
          <AppText variant="caption" color="textSecondary" numberOfLines={1}>
            {names}
          </AppText>
        </View>
        <View style={[styles.count, { backgroundColor: colors.accent }]}>
          <AppText style={[styles.countText, { color: colors.onAccent }]}>{count > 99 ? '99+' : count}</AppText>
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
      </Pressable>

      {open && (
        <Animated.View entering={FadeIn.duration(180)} style={styles.list}>
          {requests.map((p) => (
            <PersonRow
              key={p.id}
              username={p.username}
              avatarUrl={p.avatar_url}
              avatarChoice={p.avatar_choice}
              subtitle={asked(p.since)}
              onPress={() => onOpenProfile(p)}
              accessory={<RequestActions userId={p.id} username={p.username} />}
            />
          ))}
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.sm },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 60,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  faces: { flexDirection: 'row' },
  // A ring in the card's colour, so overlapping pictures read as separate.
  face: { borderRadius: radius.pill, borderWidth: 2 },
  overlap: { marginLeft: -12 },
  text: { flex: 1, gap: 1 },
  count: { minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  countText: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 16, fontVariant: ['tabular-nums'] },
  list: { gap: spacing.sm },
});
