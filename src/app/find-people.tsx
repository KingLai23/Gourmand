import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { USER_SEARCH_LIMIT, useUserSearch } from '@/api/follows';
import { AppText } from '@/components/AppText';
import { DoneHeaderButton } from '@/components/DoneHeaderButton';
import { EmptyState } from '@/components/EmptyState';
import { FollowAction } from '@/components/FollowActions';
import { LoadError } from '@/components/LoadError';
import { PersonRow } from '@/components/PersonRow';
import { SearchBar } from '@/components/SearchBar';
import { PersonListSkeleton } from '@/components/Skeleton';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

/**
 * Modal: search people by username and ask to follow them. Tapping someone opens their profile,
 * so you can see whose reviews you'd follow first. `q` starts the search (from the Followers tab).
 */
export default function FindPeopleScreen() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ q?: string }>();
  const [query, setQuery] = useState(typeof params.q === 'string' ? params.q : '');
  const debounced = useDebouncedValue(query, 300);
  const trimmed = debounced.trim();
  const search = useUserSearch(trimmed);
  const results = search.data ?? [];

  return (
    <SafeAreaView edges={['bottom']} style={[styles.flex, { backgroundColor: colors.background }]}>
      {/* Follow takes effect as you tap, so there's nothing to cancel. */}
      <DoneHeaderButton />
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
            accessory={<FollowAction userId={item.id} username={item.username} />}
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
              title="Find people to follow"
              message="Type part of a username. Once they accept your request, their reviews show on Home."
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

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { gap: spacing.sm, marginBottom: spacing.xs },
  searchRow: { flexDirection: 'row' },
  list: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.sm },
});
