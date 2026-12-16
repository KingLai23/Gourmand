import { useQueryClient } from '@tanstack/react-query';
import { router, useScrollToTop } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { friendKeys, useFriends } from '@/api/friends';
import { AppText } from '@/components/AppText';
import { useTabBarInset } from '@/components/FloatingTabBar';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { PersonRow } from '@/components/PersonRow';
import { ScrollFade, useScrollFade } from '@/components/ScrollFade';
import { TopBar } from '@/components/TopBar';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

const openAddFriend = () => router.push('/add-friend');

/** The Friends tab: everyone you've added, and a way to find more. */
export default function FriendsScreen() {
  const { colors } = useTheme();
  const tabInset = useTabBarInset();
  const queryClient = useQueryClient();
  const friends = useFriends();
  const [refreshing, setRefreshing] = useState(false);
  const list = friends.data ?? [];
  const listRef = useRef<FlatList<(typeof list)[number]>>(null);
  useScrollToTop(listRef);
  const fade = useScrollFade();

  const refresh = async () => {
    setRefreshing(true);
    await queryClient.refetchQueries({ queryKey: friendKeys.all, type: 'active' });
    setRefreshing(false);
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScrollFade scrollY={fade.scrollY}>
        <FlatList
          onScroll={fade.onScroll}
          scrollEventThrottle={16}
          ref={listRef}
          data={list}
          keyExtractor={(f) => f.id}
          contentContainerStyle={[styles.content, { paddingBottom: tabInset }]}
          contentInsetAdjustmentBehavior="automatic"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accentText} />}
          ListHeaderComponent={
            <View style={styles.header}>
              <TopBar />
              <View style={styles.titleRow}>
                <AppText variant="title" accessibilityRole="header">
                  Friends
                </AppText>
                <Button label="Add" icon="person-add" compact onPress={openAddFriend} />
              </View>
              {list.length > 0 && (
                <AppText variant="caption" color="textMuted">
                  {list.length} {list.length === 1 ? 'friend' : 'friends'}
                </AppText>
              )}
            </View>
          }
          renderItem={({ item }) => (
            <PersonRow
              username={item.username}
              avatarUrl={item.avatar_url}
              avatarChoice={item.avatar_choice}
              subtitle={`Friends since ${new Date(item.friendsSince).toLocaleDateString(undefined, {
                month: 'short',
                year: 'numeric',
              })}`}
              onPress={() => router.push(`/user/${item.id}`)}
            />
          )}
          ListEmptyComponent={
            friends.isLoading ? (
              <ActivityIndicator color={colors.accentText} />
            ) : friends.error ? (
              <EmptyState
                icon="cloud-offline-outline"
                title="Couldn’t load your friends"
                message="Pull down to try again."
              />
            ) : (
              <EmptyState
                icon="people-outline"
                title="No friends yet"
                message="Search for someone by username, or tap a reviewer’s name on any review to see their profile."
                action={<Button label="Find friends" icon="search" onPress={openAddFriend} />}
              />
            )
          }
        />
      </ScrollFade>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xxl },
  header: { gap: spacing.xs, marginBottom: spacing.sm },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
