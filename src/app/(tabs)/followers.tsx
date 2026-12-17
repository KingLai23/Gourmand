import { router, useLocalSearchParams, useScrollToTop } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useConnections, useFollowingActivity, useRemoveFollower, useUnfollow } from '@/api/follows';
import { ActionSheet } from '@/components/ActionSheet';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { FollowAction, RequestActions } from '@/components/FollowActions';
import { FollowRow } from '@/components/FollowRow';
import { useTabBarInset } from '@/components/FloatingTabBar';
import { LoadError } from '@/components/LoadError';
import { PersonRow } from '@/components/PersonRow';
import { RoundIconButton } from '@/components/PillButton';
import { ScrollFade, useScrollFade } from '@/components/ScrollFade';
import { SearchBar } from '@/components/SearchBar';
import { SegmentedControl } from '@/components/SegmentedControl';
import { PersonListSkeleton } from '@/components/Skeleton';
import { TopBar } from '@/components/TopBar';
import { useDialog } from '@/hooks/useDialog';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import { formatAgo } from '@/utils/date';
import { byLatestActivity, matchUsername } from '@/utils/followActivity';
import type { FollowPerson } from '@/utils/follows';

type ListName = 'following' | 'followers';

/** From this many people in a list, a search box filters it (review lists get one from 6). */
const SEARCH_FROM = 8;

const openFindPeople = (q?: string) => router.push(q ? { pathname: '/find-people', params: { q } } : '/find-people');
const openProfile = (p: { id: string }) => router.push(`/user/${p.id}`);

/** "Asked today", "Asked 3 days ago", "Asked Dec 2". */
function asked(since: string) {
  const ago = formatAgo(since);
  return `Asked ${ago === 'Today' || ago === 'Yesterday' ? ago.toLowerCase() : ago}`;
}

/**
 * The Followers tab: requests to follow you (accept or decline), then two lists. Following: the
 * people you follow, most recently active first, each saying whether they follow you back, then
 * your requests still waiting. Followers: the people who follow you, with Follow back.
 */
export default function FollowersScreen() {
  const { colors } = useTheme();
  const tabInset = useTabBarInset();
  const connections = useConnections();
  const activity = useFollowingActivity();
  const unfollow = useUnfollow();
  const removeFollower = useRemoveFollower();
  const [dialog, showDialog] = useDialog();
  // ?list=followers (or following) opens that list: the counts on You link here.
  const params = useLocalSearchParams<{ list?: string }>();
  const linked: ListName | null = params.list === 'following' || params.list === 'followers' ? params.list : null;
  const [list, setList] = useState<ListName>(linked ?? 'following');
  const [query, setQuery] = useState('');
  // A new link switches lists as this renders (React's pattern for state that follows a prop).
  const [seenLink, setSeenLink] = useState(linked);
  if (linked !== seenLink) {
    setSeenLink(linked);
    if (linked) {
      setList(linked);
      setQuery('');
    }
  }
  // Then the link is cleared, so the same one works again after you've switched lists by hand.
  useEffect(() => {
    if (linked) router.setParams({ list: undefined });
  }, [linked]);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshFailed, setRefreshFailed] = useState(false);
  // Kept after the sheet closes, so its title doesn't vanish while it fades out.
  const [holding, setHolding] = useState<{ person: FollowPerson; from: ListName } | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const listRef = useRef<FlatList<FollowPerson>>(null);
  useScrollToTop(listRef);
  const fade = useScrollFade();

  const c = connections.data;
  const following = useMemo(() => byLatestActivity(c?.following ?? [], activity.data), [c, activity.data]);
  const followers = c?.followers ?? [];
  const requests = c?.requests ?? [];
  const sent = c?.sent ?? [];
  const current = list === 'following' ? following : followers;
  const searchable = current.length >= SEARCH_FROM;
  const shown = searchable ? matchUsername(current, query) : current;
  // How many of the people you follow follow you back, and how many of your followers you follow.
  const mutual = (c?.following ?? []).filter((p) => c?.byId.get(p.id)?.incoming === 'accepted').length;

  // Hold the placeholders until the activity is in too, so rows don't grow a line after showing.
  const loading = connections.isLoading || (following.length > 0 && activity.isLoading);
  const nobody = !!c && !c.following.length && !c.followers.length && !c.requests.length && !c.sent.length;

  const refresh = async () => {
    setRefreshing(true);
    const [result] = await Promise.all([connections.refetch(), activity.refetch()]);
    // With people already on screen, a failed refresh keeps them and says so above them.
    setRefreshFailed(result.isError && !!c);
    setRefreshing(false);
  };

  const hold = (person: FollowPerson, from: ListName) => {
    setHolding({ person, from });
    setSheetOpen(true);
  };

  const onError = (e: Error) => showDialog({ title: 'Something went wrong', message: e.message });

  const confirmUnfollow = (p: FollowPerson) =>
    showDialog({
      title: `Unfollow ${p.username}?`,
      message: 'Their reviews will no longer show on Home. To follow them again, you’d ask again.',
      cancelLabel: 'Cancel',
      confirmLabel: 'Unfollow',
      destructive: true,
      onConfirm: () => unfollow.mutate(p.id, { onError }),
    });

  const confirmRemoveFollower = (p: FollowPerson) =>
    showDialog({
      title: `Remove ${p.username} as a follower?`,
      message: 'They won’t be told. They’d need to ask again to follow you.',
      cancelLabel: 'Cancel',
      confirmLabel: 'Remove',
      destructive: true,
      onConfirm: () => removeFollower.mutate(p.id, { onError }),
    });

  const header = (
    <View style={styles.header}>
      <TopBar />
      <View style={styles.titleRow}>
        <AppText variant="title" accessibilityRole="header">
          Followers
        </AppText>
        {/* With nobody at all, the empty message has the one button to find people. */}
        {!nobody && <Button label="Find" icon="person-add" compact onPress={() => openFindPeople()} />}
      </View>

      {refreshFailed && (
        <View style={styles.note} accessibilityRole="alert">
          <Ionicons name="cloud-offline-outline" size={16} color={colors.textMuted} />
          <AppText variant="caption" color="textSecondary" style={styles.noteText}>
            Couldn’t refresh. This is the list from before.
          </AppText>
          <Pressable onPress={refresh} hitSlop={12} accessibilityRole="button">
            <AppText variant="label" style={{ color: colors.accentText }}>
              Try again
            </AppText>
          </Pressable>
        </View>
      )}

      {requests.length > 0 && (
        <View style={styles.block}>
          <View style={styles.blockTitle}>
            <AppText variant="heading" accessibilityRole="header">
              Follow requests
            </AppText>
            <View style={[styles.count, { backgroundColor: colors.accent }]}>
              <AppText style={[styles.countText, { color: colors.onAccent }]}>{requests.length}</AppText>
            </View>
          </View>
          {requests.map((p) => (
            <PersonRow
              key={p.id}
              username={p.username}
              avatarUrl={p.avatar_url}
              avatarChoice={p.avatar_choice}
              subtitle={asked(p.since)}
              onPress={() => openProfile(p)}
              accessory={<RequestActions userId={p.id} username={p.username} />}
            />
          ))}
        </View>
      )}

      {c && !nobody && (
        <SegmentedControl<ListName>
          options={[
            { value: 'following', label: 'Following', count: c.following.length },
            { value: 'followers', label: 'Followers', count: c.followers.length },
          ]}
          value={list}
          onChange={(v) => {
            setList(v);
            setQuery('');
          }}
        />
      )}
      {current.length > 0 && (
        <AppText variant="caption" color="textMuted">
          {list === 'following'
            ? `${mutual === following.length ? (mutual === 1 ? 'Follows you back' : 'All follow you back') : `${mutual} of ${following.length} follow you back`} · most recently active first`
            : `${mutual === followers.length ? (mutual === 1 ? 'You follow them back' : 'You follow them all back') : `You follow ${mutual} of ${followers.length} back`} · A–Z`}
        </AppText>
      )}
      {searchable && (
        <SearchBar
          value={query}
          onChangeText={setQuery}
          placeholder={list === 'following' ? 'Search people you follow' : 'Search your followers'}
        />
      )}
    </View>
  );

  // Your requests still waiting, under the people you follow.
  const footer =
    list === 'following' && sent.length > 0 && !loading ? (
      <View style={[styles.block, styles.footer]}>
        <AppText variant="subheading" accessibilityRole="header">
          Waiting for them to accept
        </AppText>
        {sent.map((p) => (
          <PersonRow
            key={p.id}
            username={p.username}
            avatarUrl={p.avatar_url}
            avatarChoice={p.avatar_choice}
            subtitle={asked(p.since)}
            onPress={() => openProfile(p)}
            accessory={
              <RoundIconButton
                icon="close"
                accessibilityLabel={`Take back your request to follow ${p.username}`}
                loading={unfollow.isPending && unfollow.variables === p.id}
                onPress={() => unfollow.mutate(p.id, { onError })}
              />
            }
          />
        ))}
      </View>
    ) : undefined;

  const empty = loading ? (
    <PersonListSkeleton />
  ) : connections.error ? (
    <LoadError title="Couldn’t load the people you follow" onRetry={() => connections.refetch()} />
  ) : nobody ? (
    <EmptyState
      icon="people-outline"
      title="Follow people whose taste you trust"
      message="Ask to follow someone by username, or tap a reviewer’s name on any review. Once they accept, their reviews show on Home."
      action={<Button label="Find people" icon="search" onPress={() => openFindPeople()} />}
    />
  ) : current.length > 0 ? (
    <EmptyState
      icon="search-outline"
      title={`No one called “${query.trim()}”`}
      message="Look for them among everyone on Gourmand."
      action={
        <Button label="Search everyone" icon="search" variant="secondary" onPress={() => openFindPeople(query.trim())} />
      }
    />
  ) : list === 'following' ? (
    <EmptyState
      icon="person-add-outline"
      title={sent.length ? 'No one has accepted yet' : 'You’re not following anyone yet'}
      message={
        sent.length
          ? 'Once someone accepts your request, their reviews show on Home.'
          : 'Ask to follow someone, and once they accept, their reviews show on Home.'
      }
      action={sent.length ? undefined : <Button label="Find people" icon="search" onPress={() => openFindPeople()} />}
    />
  ) : (
    <EmptyState
      icon="people-outline"
      title="No followers yet"
      message="When someone asks to follow you, their request shows here for you to accept."
    />
  );

  return (
    <SafeAreaView edges={['top']} style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScrollFade scrollY={fade.scrollY}>
        <FlatList
          onScroll={fade.onScroll}
          scrollEventThrottle={16}
          ref={listRef}
          data={loading ? [] : shown}
          keyExtractor={(p) => p.id}
          contentContainerStyle={[styles.content, { paddingBottom: tabInset }]}
          contentInsetAdjustmentBehavior="automatic"
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accentText} />}
          ListHeaderComponent={header}
          renderItem={({ item }) =>
            list === 'following' ? (
              <FollowRow
                username={item.username}
                avatarUrl={item.avatar_url}
                avatarChoice={item.avatar_choice}
                followsYou={c?.byId.get(item.id)?.incoming === 'accepted'}
                activity={activity.data ? (activity.data.get(item.id) ?? { count: 0, latest: null }) : undefined}
                onPress={() => openProfile(item)}
                onLongPress={() => hold(item, 'following')}
              />
            ) : (
              <PersonRow
                username={item.username}
                avatarUrl={item.avatar_url}
                avatarChoice={item.avatar_choice}
                onPress={() => openProfile(item)}
                onLongPress={() => hold(item, 'followers')}
                accessory={<FollowAction userId={item.id} username={item.username} />}
              />
            )
          }
          ListEmptyComponent={empty}
          ListFooterComponent={footer}
        />
      </ScrollFade>

      <ActionSheet
        visible={sheetOpen}
        title={holding?.person.username ?? ''}
        options={[
          {
            label: 'View profile',
            icon: 'person-outline',
            onPress: () => holding && openProfile(holding.person),
          },
          holding?.from === 'followers'
            ? {
                label: 'Remove follower',
                icon: 'person-remove-outline',
                onPress: () => holding && confirmRemoveFollower(holding.person),
              }
            : {
                label: 'Unfollow',
                icon: 'person-remove-outline',
                onPress: () => holding && confirmUnfollow(holding.person),
              },
        ]}
        onClose={() => setSheetOpen(false)}
      />
      {dialog}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xxl },
  header: { gap: spacing.md, marginBottom: spacing.xs },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 36 },
  note: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  noteText: { flex: 1 },
  block: { gap: spacing.sm },
  blockTitle: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  count: { minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  countText: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 16 },
  footer: { marginTop: spacing.lg },
});
