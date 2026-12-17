import { router, useScrollToTop } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useFriendActivity, useFriends, useRemoveFriend, type Friend } from '@/api/friends';
import { ActionSheet } from '@/components/ActionSheet';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { useTabBarInset } from '@/components/FloatingTabBar';
import { FriendRow } from '@/components/FriendRow';
import { LoadError } from '@/components/LoadError';
import { ScrollFade, useScrollFade } from '@/components/ScrollFade';
import { SearchBar } from '@/components/SearchBar';
import { PersonListSkeleton } from '@/components/Skeleton';
import { TopBar } from '@/components/TopBar';
import { useDialog } from '@/hooks/useDialog';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import { byLatestActivity, matchFriends } from '@/utils/friendActivity';

/** From this many friends, a search box filters the list (review lists get one from 6). */
const FRIEND_SEARCH_FROM = 8;

const openAddFriend = (q?: string) => router.push(q ? { pathname: '/add-friend', params: { q } } : '/add-friend');

/** The Friends tab: everyone you've added, most recently active first, and what they last ate. */
export default function FriendsScreen() {
  const { colors } = useTheme();
  const tabInset = useTabBarInset();
  const friends = useFriends();
  const activity = useFriendActivity();
  const remove = useRemoveFriend();
  const [dialog, showDialog] = useDialog();
  const [refreshing, setRefreshing] = useState(false);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [holding, setHolding] = useState<Friend | null>(null);

  const all = useMemo(() => byLatestActivity(friends.data ?? [], activity.data), [friends.data, activity.data]);
  const searchable = all.length >= FRIEND_SEARCH_FROM;
  const list = searchable ? matchFriends(all, query) : all;
  const listRef = useRef<FlatList<Friend>>(null);
  useScrollToTop(listRef);
  const fade = useScrollFade();

  // Hold the placeholders until the activity is in too, so rows don't grow a line after showing.
  const loading = friends.isLoading || (!!friends.data?.length && activity.isLoading);
  const noFriends = !loading && !friends.error && all.length === 0;

  const refresh = async () => {
    setRefreshing(true);
    const [result] = await Promise.all([friends.refetch(), activity.refetch()]);
    // With friends already on screen, a failed refresh keeps them and says so above them.
    setRefreshFailed(result.isError && all.length > 0);
    setRefreshing(false);
  };

  const confirmRemove = (friend: Friend) =>
    showDialog({
      title: `Remove ${friend.username} from your friends?`,
      message: 'Their reviews will no longer show on Home.',
      cancelLabel: 'Cancel',
      confirmLabel: 'Remove',
      destructive: true,
      onConfirm: () =>
        remove.mutate(friend.id, {
          onError: (e) => showDialog({ title: `Couldn’t remove ${friend.username}`, message: e.message }),
        }),
    });

  const header = (
    <View style={styles.header}>
      <TopBar />
      <View style={styles.titleRow}>
        <AppText variant="title" accessibilityRole="header">
          Friends
        </AppText>
        {/* With no friends, the empty message has the one button to find some. */}
        {!noFriends && <Button label="Add" icon="person-add" compact onPress={() => openAddFriend()} />}
      </View>
      {all.length > 0 && (
        <AppText variant="caption" color="textMuted">
          {all.length} {all.length === 1 ? 'friend' : 'friends'} · most recently active first
        </AppText>
      )}
      {searchable && <SearchBar value={query} onChangeText={setQuery} placeholder="Search your friends" />}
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
    </View>
  );

  const empty = loading ? (
    <PersonListSkeleton />
  ) : friends.error ? (
    <LoadError title="Couldn’t load your friends" onRetry={() => friends.refetch()} />
  ) : all.length > 0 ? (
    <EmptyState
      icon="search-outline"
      title={`No friends called “${query.trim()}”`}
      message="Look for them among everyone on Gourmand."
      action={<Button label="Search everyone" icon="search" variant="secondary" onPress={() => openAddFriend(query.trim())} />}
    />
  ) : (
    <EmptyState
      icon="people-outline"
      title="No friends yet"
      message="Search for someone by username, or tap a reviewer’s name on any review to see their profile."
      action={<Button label="Find friends" icon="search" onPress={() => openAddFriend()} />}
    />
  );

  return (
    <SafeAreaView edges={['top']} style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScrollFade scrollY={fade.scrollY}>
        <FlatList
          onScroll={fade.onScroll}
          scrollEventThrottle={16}
          ref={listRef}
          data={loading ? [] : list}
          keyExtractor={(f) => f.id}
          contentContainerStyle={[styles.content, { paddingBottom: tabInset }]}
          contentInsetAdjustmentBehavior="automatic"
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accentText} />}
          ListHeaderComponent={header}
          renderItem={({ item }) => (
            <FriendRow
              username={item.username}
              avatarUrl={item.avatar_url}
              avatarChoice={item.avatar_choice}
              activity={activity.data ? (activity.data.get(item.id) ?? { count: 0, latest: null }) : undefined}
              onPress={() => router.push(`/user/${item.id}`)}
              onLongPress={() => setHolding(item)}
            />
          )}
          ListEmptyComponent={empty}
        />
      </ScrollFade>

      <ActionSheet
        visible={holding !== null}
        title={holding?.username ?? ''}
        options={[
          {
            label: 'View profile',
            icon: 'person-outline',
            onPress: () => holding && router.push(`/user/${holding.id}`),
          },
          {
            label: 'Remove friend',
            icon: 'person-remove-outline',
            onPress: () => holding && confirmRemove(holding),
          },
        ]}
        onClose={() => setHolding(null)}
      />
      {dialog}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xxl },
  header: { gap: spacing.sm, marginBottom: spacing.xs },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 36 },
  note: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  noteText: { flex: 1 },
});
