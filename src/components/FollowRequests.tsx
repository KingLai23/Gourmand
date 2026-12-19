import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useUnfollow } from '@/api/follows';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { SnowCaps } from '@/components/Christmas';
import { RequestActions } from '@/components/FollowActions';
import { RoundIconButton } from '@/components/PillButton';
import { PersonRow } from '@/components/PersonRow';
import { useDialog } from '@/hooks/useDialog';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import { formatAgo } from '@/utils/date';
import type { FollowPerson } from '@/utils/follows';
import { reviewersLine } from '@/utils/reviewers';

const FACES = 3;
const FACE = 32;
/** An open group shows this many people, then "Show N more". */
const FIRST = 3;

function ago(since: string) {
  const a = formatAgo(since);
  return a === 'Today' || a === 'Yesterday' ? a.toLowerCase() : a;
}

/** "Asked today", "Asked 3 days ago": when someone asked to follow you. */
export function asked(since: string) {
  return `Asked ${ago(since)}`;
}

/** "Sent today", "Sent 3 days ago": when you asked to follow someone. */
export function sentAgo(since: string) {
  return `Sent ${ago(since)}`;
}

/**
 * Requests to follow you, folded by default (user request 2026-12-17): the newest askers'
 * pictures, "maya and 3 others", an accent count (they wait on you) and a chevron. Open, each
 * request has Accept and ✕. The tab bar's badge still counts them, so folding hides nothing.
 */
export function FollowRequests({
  requests,
  onOpenProfile,
}: {
  /** Newest first. */
  requests: FollowPerson[];
  onOpenProfile: (person: FollowPerson) => void;
}) {
  const names = reviewersLine(false, requests.map((p) => p.username)) ?? '';
  const n = requests.length;
  return (
    <FoldedGroup
      people={requests}
      title="Follow requests"
      line={names}
      label={`${n} follow ${n === 1 ? 'request' : 'requests'}, from ${names}`}
      openHint="Shows the requests, to accept or decline"
      strong
      renderRow={(p) => (
        <PersonRow
          flat
          username={p.username}
          avatarUrl={p.avatar_url}
          avatarChoice={p.avatar_choice}
          subtitle={asked(p.since)}
          onPress={() => onOpenProfile(p)}
          accessory={<RequestActions userId={p.id} username={p.username} />}
        />
      )}
    />
  );
}

/**
 * Your requests to follow people that they haven't answered, folded by default under the requests
 * to you (user request 2026-12-17). A quiet count, as there's nothing for you to do; open, each
 * has a ✕ to take it back.
 */
export function SentRequests({
  sent,
  onOpenProfile,
}: {
  /** Newest first. */
  sent: FollowPerson[];
  onOpenProfile: (person: FollowPerson) => void;
}) {
  const names = reviewersLine(false, sent.map((p) => p.username)) ?? '';
  const n = sent.length;
  return (
    <FoldedGroup
      people={sent}
      title="Requests you sent"
      line={`Waiting on ${names}`}
      label={`${n} ${n === 1 ? 'request' : 'requests'} you sent, waiting on ${names}`}
      openHint="Shows your requests, to take one back"
      renderRow={(p) => (
        <PersonRow
          flat
          username={p.username}
          avatarUrl={p.avatar_url}
          avatarChoice={p.avatar_choice}
          subtitle={sentAgo(p.since)}
          onPress={() => onOpenProfile(p)}
          accessory={<TakeBack userId={p.id} username={p.username} />}
        />
      )}
    />
  );
}

function TakeBack({ userId, username }: { userId: string; username: string }) {
  const unfollow = useUnfollow();
  const [dialog, showDialog] = useDialog();
  return (
    <>
      <RoundIconButton
        icon="close"
        accessibilityLabel={`Take back your request to follow ${username}`}
        loading={unfollow.isPending}
        onPress={() =>
          unfollow.mutate(userId, {
            onError: (e) => showDialog({ title: 'Something went wrong', message: e.message }),
          })
        }
      />
      {dialog}
    </>
  );
}

/**
 * One box that folds: a summary row (pictures, title over a line of names, the count, a chevron),
 * and when open, the people under it in the same box, split by hairlines, so a person never looks
 * like a second card. Past three, "Show N more".
 */
function FoldedGroup({
  people,
  title,
  line,
  label,
  openHint,
  strong,
  renderRow,
}: {
  people: FollowPerson[];
  title: string;
  line: string;
  label: string;
  openHint: string;
  /** An accent count, for what waits on you; otherwise a quiet one. */
  strong?: boolean;
  renderRow: (person: FollowPerson) => ReactNode;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const count = people.length;
  const shown = all ? people : people.slice(0, FIRST);
  const more = count - shown.length;
  const hairline = { backgroundColor: colors.border };

  return (
    // The box clips its corners, so its Christmas snow sits beside it, in a wrapper its size.
    <View>
      <View style={[styles.box, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Pressable
          onPress={() => {
            setOpen((o) => !o);
            setAll(false);
          }}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ expanded: open }}
          accessibilityHint={open ? 'Folds them away' : openHint}
          style={({ pressed }) => [styles.summary, pressed && { backgroundColor: colors.surfaceRaised }]}>
          <View style={styles.faces}>
            {people.slice(0, FACES).map((p, i) => (
              <View
                key={p.id}
                style={[styles.face, i > 0 && styles.overlap, { borderColor: colors.surface, zIndex: FACES - i }]}>
                <Avatar uri={p.avatar_url} choice={p.avatar_choice} name={p.username} size={FACE} />
              </View>
            ))}
          </View>
          <View style={styles.text}>
            <AppText variant="subheading" accessibilityRole="header">
              {title}
            </AppText>
            <AppText variant="caption" color="textSecondary" numberOfLines={1}>
              {line}
            </AppText>
          </View>
          <View style={[styles.count, { backgroundColor: strong ? colors.accent : colors.surfaceRaised }]}>
            <AppText style={[styles.countText, { color: strong ? colors.onAccent : colors.textSecondary }]}>
              {count > 99 ? '99+' : count}
            </AppText>
          </View>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
        </Pressable>

        {open && (
          <Animated.View entering={FadeIn.duration(180)}>
            {shown.map((p) => (
              <View key={p.id}>
                <View style={[styles.hairline, hairline]} />
                {renderRow(p)}
              </View>
            ))}
            {more > 0 && (
              <>
                <View style={[styles.hairline, hairline]} />
                <Pressable
                  onPress={() => setAll(true)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.more, pressed && { backgroundColor: colors.surfaceRaised }]}>
                  <AppText variant="label" style={{ color: colors.accentText }}>
                    Show {more} more
                  </AppText>
                </Pressable>
              </>
            )}
          </Animated.View>
        )}
      </View>
      <SnowCaps right />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: radius.lg, borderWidth: 1, overflow: 'hidden' },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 60,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
  },
  faces: { flexDirection: 'row' },
  // A ring in the box's colour, so overlapping pictures read as separate.
  face: { borderRadius: radius.pill, borderWidth: 2 },
  overlap: { marginLeft: -12 },
  text: { flex: 1, gap: 1 },
  count: { minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  countText: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 16, fontVariant: ['tabular-nums'] },
  hairline: { height: StyleSheet.hairlineWidth, marginLeft: spacing.md },
  more: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
