import { router, useScrollToTop } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useMapRestaurants, useRestaurantList } from '@/api/restaurants';
import { AppText } from '@/components/AppText';
import { useTabBarInset } from '@/components/FloatingTabBar';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { AreaChips } from '@/components/map/AreaChips';
import { MapToggleButton } from '@/components/map/MapToggleButton';
import { RestaurantsMap } from '@/components/map/RestaurantsMap';
import { RestaurantCard } from '@/components/RestaurantCard';
import { SearchBar } from '@/components/SearchBar';
import { ScrollFade, useScrollFade } from '@/components/ScrollFade';
import { TopBar } from '@/components/TopBar';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useMapView } from '@/hooks/useMapView';
import { setRestaurantFilters, useRestaurantFilters } from '@/hooks/useRestaurantFilters';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import {
  activeFilterChips,
  clearFilter,
  resetFilters,
  sortMetric,
  sortShortLabel,
} from '@/utils/restaurantFilters';

export default function RestaurantsScreen() {
  const { colors } = useTheme();
  const tabInset = useTabBarInset();
  const filters = useRestaurantFilters();
  const [search, setSearch] = useState(filters.name);
  const debounced = useDebouncedValue(search, 300);
  const [refreshing, setRefreshing] = useState(false);
  const [showMap, setShowMap] = useMapView('restaurants');

  // The search box feeds the shared filters after a short pause in typing.
  useEffect(() => {
    setRestaurantFilters((f) => (f.name === debounced ? f : { ...f, name: debounced }));
  }, [debounced]);

  const list = useRestaurantList(filters);
  const rows = list.data?.pages.flat() ?? [];
  const listRef = useRef<FlatList<(typeof rows)[number]>>(null);
  useScrollToTop(listRef);
  const fade = useScrollFade();
  const chips = activeFilterChips(filters);
  const metric = sortMetric(filters.sort);
  const filtering = chips.length > 0 || filters.name.trim().length > 0;

  const refresh = async () => {
    setRefreshing(true);
    await list.refetch();
    setRefreshing(false);
  };

  const header = (
    <View style={styles.header}>
      <TopBar />
      <AppText variant="title" accessibilityRole="header">
        Restaurants
      </AppText>
      <View style={styles.searchRow}>
        <SearchBar value={search} onChangeText={setSearch} />
        <Pressable
          onPress={() => router.push('/filters')}
          hitSlop={{ top: 2, bottom: 2 }}
          accessibilityRole="button"
          accessibilityLabel={`Sort and filter${chips.length ? `, ${chips.length} filters on` : ''}`}
          style={({ pressed }) => [
            styles.filterButton,
            {
              backgroundColor: chips.length ? colors.accent : colors.surface,
              borderColor: colors.border,
              opacity: pressed ? 0.8 : 1,
            },
          ]}>
          <Ionicons name="options-outline" size={19} color={chips.length ? colors.onAccent : colors.text} />
          {chips.length > 0 && (
            <View style={[styles.count, { backgroundColor: colors.text }]}>
              <AppText style={[styles.countText, { color: colors.background }]}>{chips.length}</AppText>
            </View>
          )}
        </Pressable>
        <MapToggleButton showingMap={showMap} onToggle={() => setShowMap(!showMap)} />
      </View>

      {chips.length > 0 && (
        <View style={styles.chips}>
          {chips.map((chip) => (
            <Pressable
              key={chip.key}
              onPress={() => setRestaurantFilters((f) => clearFilter(f, chip.key))}
              hitSlop={{ top: 8, bottom: 8 }}
              accessibilityRole="button"
              accessibilityLabel={`Remove filter ${chip.label}`}
              style={[styles.chip, { backgroundColor: colors.surface, borderColor: colors.accentText }]}>
              <AppText variant="caption">{chip.label}</AppText>
              <Ionicons name="close" size={14} color={colors.textMuted} />
            </Pressable>
          ))}
          <Pressable
            onPress={() => setRestaurantFilters(resetFilters)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Clear all filters"
            style={styles.clearAll}>
            <AppText variant="caption" style={{ color: colors.accentText }}>
              Clear all
            </AppText>
          </Pressable>
        </View>
      )}

      {showMap ? (
        <AreaChips />
      ) : (
        <AppText variant="caption" color="textMuted">
          {list.isLoading ? ' ' : `${rows.length}${list.hasNextPage ? '+' : ''} ${rows.length === 1 ? 'restaurant' : 'restaurants'} · ${sortShortLabel(filters.sort)}`}
        </AppText>
      )}
    </View>
  );

  if (showMap) {
    return (
      <SafeAreaView edges={['top']} style={[styles.flex, { backgroundColor: colors.background }]}>
        {header}
        <MapOfRestaurants bottomInset={tabInset} filtered={chips.length > 0} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={[styles.flex, { backgroundColor: colors.background }]}>
      {header}
      <ScrollFade scrollY={fade.scrollY}>
        <FlatList
          onScroll={fade.onScroll}
          scrollEventThrottle={16}
          ref={listRef}
          data={rows}
          keyExtractor={(r, i) => r.id ?? String(i)}
          renderItem={({ item }) => (
            <RestaurantCard
              restaurant={item}
              metric={metric}
              onPress={() => item.id && router.push(`/restaurant/${item.id}`)}
            />
          )}
          contentContainerStyle={[styles.list, { paddingBottom: tabInset }]}
          contentInsetAdjustmentBehavior="automatic"
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          // Fade the old list while a new filter loads, instead of flashing a spinner.
          style={{ opacity: list.isPlaceholderData ? 0.5 : 1 }}
          onEndReachedThreshold={0.5}
          onEndReached={() => {
            if (list.hasNextPage && !list.isFetchingNextPage) list.fetchNextPage();
          }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accentText} />}
          ListFooterComponent={
            list.isFetchingNextPage ? <ActivityIndicator color={colors.accentText} style={styles.footer} /> : undefined
          }
          ListEmptyComponent={
            list.isLoading ? (
              <ActivityIndicator color={colors.accentText} style={styles.footer} />
            ) : list.error ? (
              <EmptyState
                icon="cloud-offline-outline"
                title="Couldn’t load restaurants"
                message="Check your connection and try again."
                action={<Button label="Try again" variant="secondary" onPress={() => list.refetch()} />}
              />
            ) : filtering ? (
              <EmptyState
                icon="funnel-outline"
                title="No matches"
                message="No reviewed restaurants match these filters."
                action={
                  <Button
                    label="Clear filters"
                    variant="secondary"
                    onPress={() => {
                      setSearch('');
                      setRestaurantFilters((f) => ({ ...resetFilters(f), name: '' }));
                    }}
                  />
                }
              />
            ) : (
              <EmptyState
                icon="restaurant-outline"
                title="No restaurants yet"
                message="Every restaurant with at least one review shows up here."
                action={<Button label="Write a review" icon="add" onPress={() => router.push('/review/new')} />}
              />
            )
          }
        />
      </ScrollFade>
    </SafeAreaView>
  );
}

/** The same filtered restaurants as the list, as pins with a row of cards for those in view. */
function MapOfRestaurants({ bottomInset, filtered }: { bottomInset: number; filtered: boolean }) {
  const filters = useRestaurantFilters();
  const places = useMapRestaurants(filters);
  return (
    <RestaurantsMap
      restaurants={places.data}
      loading={places.isLoading}
      failed={places.isError}
      onRetry={() => places.refetch()}
      variant="carousel"
      showUnreviewed={!filtered && !filters.name.trim()}
      bottomInset={bottomInset}
      countSuffix={filtered ? 'filtered' : undefined}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.sm, gap: spacing.md },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  filterButton: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: {
    position: 'absolute',
    top: -6,
    right: -6,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { fontFamily: fonts.semibold, fontSize: 11, lineHeight: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'center' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 32,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  clearAll: { paddingVertical: 4 },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.sm },
  footer: { padding: spacing.lg },
});
