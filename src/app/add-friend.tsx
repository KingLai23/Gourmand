import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Platform, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import { USER_SEARCH_LIMIT, useAddFriend, useFriends, useUserSearch } from '@/api/friends';
import { AppText } from '@/components/AppText';
import { EmptyState } from '@/components/EmptyState';
import { LoadError } from '@/components/LoadError';
import { PersonRow } from '@/components/PersonRow';
import { SearchBar } from '@/components/SearchBar';
import { PersonListSkeleton } from '@/components/Skeleton';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useDialog } from '@/hooks/useDialog';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

/**
 * Modal: search people by username and add them as friends. Tapping someone opens their profile,
 * so you can see whose reviews you'd follow first. `q` starts the search (from the Friends tab).
 */
export default function AddFriendScreen() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ q?: string }>();
  const [query, setQuery] = useState(typeof params.q === 'string' ? params.q : '');
  const debounced = useDebouncedValue(query, 300);
  const trimmed = debounced.trim();
  const search = useUserSearch(trimmed);
  const friends = useFriends();
  const friendIds = new Set((friends.data ?? []).map((f) => f.id));
  const results = search.data ?? [];

  return (
    <SafeAreaView edges={['bottom']} style={[styles.flex, { backgroundColor: colors.background }]}>
      {Platform.OS === 'ios' && (
        // Swiping down also closes it, but nothing on screen said so.
        <Stack.Screen
          options={{
            headerLeft: () => (
              <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button">
                <AppText style={[styles.cancel, { color: colors.accentText }]}>Cancel</AppText>
              </Pressable>
            ),
          }}
        />
      )}
      <FlatList
        data={trimmed ? results : []}
        keyExtractor={(p) => p.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.list}
        contentInsetAdjustmentBehavior="automatic"
        renderItem={({ item }) => (
          <PersonRow
            username={item.username}
            avatarUrl={item.avatar_url}
            avatarChoice={item.avatar_choice}
            onPress={() => router.push(`/user/${item.id}`)}
            accessory={<AddButton userId={item.id} username={item.username} added={friendIds.has(item.id)} />}
          />
        )}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.searchRow}>
              <SearchBar value={query} onChangeText={setQuery} placeholder="Search by username" autoFocus />
            </View>
            {trimmed && results.length === USER_SEARCH_LIMIT ? (
              <AppText variant="caption" color="textMuted">
                Showing the first {USER_SEARCH_LIMIT}. Type more of the name to narrow it down.
              </AppText>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          !trimmed ? (
            <EmptyState
              icon="people-outline"
              title="Find your friends"
              message="Type part of a username. Their reviews will show up on your Home page."
            />
          ) : search.isLoading ? (
            <PersonListSkeleton rows={3} label="Searching" />
          ) : search.error ? (
            <LoadError title="Couldn’t search" onRetry={() => search.refetch()} />
          ) : (
            <EmptyState
              icon="search-outline"
              title={`No one called “${trimmed}”`}
              message="Usernames are one word. Try part of it, or check the spelling with them."
            />
          )
        }
      />
    </SafeAreaView>
  );
}

function AddButton({ userId, username, added }: { userId: string; username: string; added: boolean }) {
  const { colors } = useTheme();
  const add = useAddFriend();
  const [dialog, showDialog] = useDialog();

  if (added) {
    return (
      <View style={styles.added} accessible accessibilityLabel={`${username} is your friend`}>
        <Ionicons name="checkmark" size={16} color={colors.textMuted} />
        <AppText variant="label" color="textMuted">
          Added
        </AppText>
      </View>
    );
  }
  return (
    <>
      <Pressable
        onPress={() =>
          add.mutate(userId, { onError: (e) => showDialog({ title: `Couldn’t add ${username}`, message: e.message }) })
        }
        disabled={add.isPending}
        // 36 tall to sit in the row; 44 to touch.
        hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
        accessibilityRole="button"
        accessibilityLabel={`Add ${username} as a friend`}
        accessibilityState={{ busy: add.isPending }}
        style={({ pressed }) => [
          styles.addButton,
          { backgroundColor: colors.accent, opacity: pressed || add.isPending ? 0.7 : 1 },
        ]}>
        {add.isPending ? (
          <ActivityIndicator size="small" color={colors.onAccent} />
        ) : (
          <>
            <Ionicons name="person-add" size={14} color={colors.onAccent} />
            <AppText variant="label" style={{ color: colors.onAccent }}>
              Add
            </AppText>
          </>
        )}
      </Pressable>
      {dialog}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  cancel: { fontFamily: fonts.medium, fontSize: 17, lineHeight: 22 },
  header: { gap: spacing.sm, marginBottom: spacing.xs },
  searchRow: { flexDirection: 'row' },
  list: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.sm },
  added: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.sm },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minWidth: 72,
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
  },
});
