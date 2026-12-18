import { router, useScrollToTop } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import {
  NEAREST_RADIUS_KM,
  useMapRestaurants,
  useNearestRestaurants,
  usePlacePeople,
  useRestaurantCount,
  useRestaurantList,
} from '@/api/restaurants';
import { useWatchlist } from '@/api/watchlist';
import { ActionSheet } from '@/components/ActionSheet';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { FilterChip } from '@/components/FilterChip';
import { useTabBarInset } from '@/components/FloatingTabBar';
import { LoadError } from '@/components/LoadError';
import { AreaChips } from '@/components/map/AreaChips';
import { MapToggleButton } from '@/components/map/MapToggleButton';
import { RestaurantsMap } from '@/components/map/RestaurantsMap';
import { RestaurantCard } from '@/components/RestaurantCard';
import { ScrollFade, useScrollFade } from '@/components/ScrollFade';
import { SearchBar } from '@/components/SearchBar';
import { RestaurantListSkeleton } from '@/components/Skeleton';
import { TopBar } from '@/components/TopBar';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { setMapArea, useMapArea } from '@/hooks/useMapArea';
import { useMapView } from '@/hooks/useMapView';
import { setRestaurantFilters, useRestaurantFilters } from '@/hooks/useRestaurantFilters';
import { getCurrentPoint } from '@/lib/location';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import type { RestaurantStats } from '@/types/models';
import {
  SORT_OPTIONS,
  activeFilterChips,
  clearFilter,
  competitionRanks,
  isRankedSort,
  resetFilters,
  sortMetric,
  sortShortLabel,
  type SortKey,
} from '@/utils/restaurantFilters';

type Row = RestaurantStats & { distance?: number };

const restaurantsLabel = (n: number) => `${n} ${n === 1 ? 'restaurant' : 'restaurants'}`;

export default function RestaurantsScreen() {
  const { colors } = useTheme();
  const tabInset = useTabBarInset();
  const filters = useRestaurantFilters();
  const [search, setSearch] = useState(filters.name);
  const debounced = useDebouncedValue(search, 300);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [showMap, setShowMap] = useMapView('restaurants');
  const area = useMapArea();

  // The search box feeds the shared filters after a short pause in typing.
  useEffect(() => {
    setRestaurantFilters((f) => (f.name === debounced ? f : { ...f, name: debounced }));
  }, [debounced]);

  const nearest = filters.sort === 'nearest';
  const list = useRestaurantList(filters, !nearest);
  const near = useNearestRestaurants(filters, area, nearest && !showMap);
  const count = useRestaurantCount(filters, !nearest && !showMap);
  const people = usePlacePeople();
  const signedIn = useAuth().session !== null;
  const watchlist = useWatchlist();
  const watchedIds = useMemo(
    () => new Set((watchlist.data ?? []).map((w) => w.restaurant.id)),
    [watchlist.data],
  );

  const rows: Row[] = useMemo(
    () => (nearest ? (near.data ?? []) : (list.data?.pages.flat() ?? [])),
    [nearest, near.data, list.data],
  );
  const metric = useMemo(() => sortMetric(filters.sort), [filters.sort]);
  const ranks = useMemo(
    () => (isRankedSort(filters.sort) ? competitionRanks(rows.map((r) => (metric ? r[metric.column] : r.avg_overall))) : null),
    [filters.sort, rows, metric],
  );

  const listRef = useRef<FlatList<Row>>(null);
  useScrollToTop(listRef);
  const fade = useScrollFade();
  const chips = activeFilterChips(filters);
  const query = filters.name.trim();

  const active = nearest ? near : list;
  const loading = nearest ? !!area && near.isLoading : list.isLoading;
  const stale = active.isPlaceholderData;

  const refresh = async () => {
    setRefreshing(true);
    const [result] = await Promise.all([active.refetch(), people.refetch(), watchlist.refetch()]);
    // With a list already on screen, a failed refresh keeps it and says so above it.
    setRefreshFailed(result.isError && rows.length > 0);
    setRefreshing(false);
  };

  const chooseSort = async (sort: SortKey) => {
    setRestaurantFilters((f) => ({ ...f, sort }));
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
    // "Nearest" needs somewhere to measure from: try the phone's location, as "Near me" does.
    // If that's refused, the area chips under the sort let you type an area instead.
    if (sort === 'nearest' && !area) {
      const here = await getCurrentPoint();
      if (here.ok) setMapArea({ kind: 'me', label: 'Near me', ...here.point });
    }
  };

  const countLabel = nearest
    ? area && !loading
      ? `${restaurantsLabel(rows.length)} within ${NEAREST_RADIUS_KM} km`
      : ' '
    : count.data != null
      ? restaurantsLabel(count.data)
      : list.data
        ? `${restaurantsLabel(rows.length)}${list.hasNextPage ? '+' : ''}`
        : ' ';

  const header = (
    <View style={styles.header}>
      <TopBar />
      <AppText variant="title" accessibilityRole="header">
        Restaurants
      </AppText>
      <View style={styles.searchRow}>
        <SearchBar value={search} onChangeText={setSearch} />
        <FiltersButton count={chips.length} />
        <MapToggleButton showingMap={showMap} onToggle={() => setShowMap(!showMap)} />
      </View>

      {chips.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={styles.bleed}
          contentContainerStyle={styles.chips}>
          {chips.map((chip) => (
            <FilterChip
              key={chip.key}
              label={chip.label}
              selected
              removable
              onPress={() => setRestaurantFilters((f) => clearFilter(f, chip.key))}
            />
          ))}
          <Pressable
            onPress={() => setRestaurantFilters(resetFilters)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Clear all filters"
            style={styles.clearAll}>
            <AppText variant="label" style={{ color: colors.accentText }}>
              Clear all
            </AppText>
          </Pressable>
        </ScrollView>
      )}

      {showMap ? (
        <AreaChips />
      ) : (
        <>
          <View style={styles.metaRow}>
            <AppText variant="caption" color="textMuted" style={styles.count} numberOfLines={1}>
              {countLabel}
            </AppText>
            <SortPill label={sortShortLabel(filters.sort)} onPress={() => setSortOpen(true)} />
          </View>
          {nearest && <AreaChips />}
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
        </>
      )}
    </View>
  );

  const sortSheet = (
    <ActionSheet
      visible={sortOpen}
      title="Sort by"
      options={SORT_OPTIONS.map((o) => ({
        label: o.label,
        icon: o.icon,
        selected: o.value === filters.sort,
        onPress: () => chooseSort(o.value),
      }))}
      onClose={() => setSortOpen(false)}
    />
  );

  if (showMap) {
    return (
      <SafeAreaView edges={['top']} style={[styles.flex, { backgroundColor: colors.background }]}>
        <View style={styles.mapHeader}>{header}</View>
        <MapOfRestaurants bottomInset={tabInset} filtered={chips.length > 0} />
      </SafeAreaView>
    );
  }

  const clearSearch = () => {
    setSearch('');
    setRestaurantFilters((f) => ({ ...f, name: '' }));
  };

  const empty = loading ? (
    <RestaurantListSkeleton ranked={isRankedSort(filters.sort)} />
  ) : nearest && !area ? (
    <EmptyState
      icon="navigate-outline"
      title="Closest to where?"
      message="Choose Near me, or an area or address, to sort by distance."
    />
  ) : active.error ? (
    <LoadError title="Couldn’t load restaurants" onRetry={() => active.refetch()} />
  ) : chips.length > 0 ? (
    <EmptyState
      icon="funnel-outline"
      title="No matches"
      message="No reviewed restaurants match these filters."
      action={<Button label="Clear filters" variant="secondary" onPress={() => setRestaurantFilters(resetFilters)} />}
    />
  ) : query ? (
    <EmptyState
      icon="search-outline"
      title={`No places match “${query}”`}
      message="Only places with at least one review show up here."
      action={<Button label="Clear search" variant="secondary" onPress={clearSearch} />}
    />
  ) : nearest ? (
    <EmptyState
      icon="navigate-outline"
      title="Nothing reviewed nearby"
      message={`No one has reviewed a place within ${NEAREST_RADIUS_KM} km of ${area?.kind === 'place' ? area.label : 'you'} yet.`}
    />
  ) : (
    <EmptyState
      icon="restaurant-outline"
      title="No restaurants yet"
      message="Every restaurant with at least one review shows up here."
      action={signedIn ? <Button label="Write a review" icon="add" onPress={() => router.push('/review/new')} /> : undefined}
    />
  );

  const footer = nearest ? undefined : list.isFetchingNextPage ? (
    <ActivityIndicator color={colors.accentText} style={styles.footer} />
  ) : list.isFetchNextPageError ? (
    <View style={styles.moreError} accessibilityRole="alert">
      <AppText variant="caption" color="textSecondary">
        Couldn’t load more restaurants.
      </AppText>
      <Button label="Try again" variant="secondary" compact onPress={() => list.fetchNextPage()} />
    </View>
  ) : undefined;

  return (
    <SafeAreaView edges={['top']} style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScrollFade scrollY={fade.scrollY}>
        <FlatList
          onScroll={fade.onScroll}
          scrollEventThrottle={16}
          ref={listRef}
          data={rows}
          keyExtractor={(r, i) => r.id ?? String(i)}
          ListHeaderComponent={header}
          renderItem={({ item, index }) => (
            // Fade the old list while a new filter loads, instead of flashing a spinner.
            <View style={{ opacity: stale ? 0.5 : 1 }}>
              <RestaurantCard
                restaurant={item}
                metric={metric}
                rank={ranks?.[index]}
                distance={item.distance}
                watched={!!item.id && watchedIds.has(item.id)}
                people={
                  item.id && people.data
                    ? { mine: people.data.mine.has(item.id), following: people.data.following.get(item.id) ?? [] }
                    : null
                }
                onPress={() => item.id && router.push(`/restaurant/${item.id}`)}
              />
            </View>
          )}
          contentContainerStyle={[styles.list, { paddingBottom: tabInset }]}
          contentInsetAdjustmentBehavior="automatic"
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          onEndReachedThreshold={0.5}
          onEndReached={() => {
            if (!nearest && list.hasNextPage && !list.isFetchingNextPage && !list.isFetchNextPageError) {
              list.fetchNextPage();
            }
          }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accentText} />}
          ListFooterComponent={footer}
          ListEmptyComponent={empty}
        />
      </ScrollFade>
      {sortSheet}
    </SafeAreaView>
  );
}

/** Opens the Filters sheet. Filled with the accent, and showing how many, while any are on. */
function FiltersButton({ count }: { count: number }) {
  const { colors } = useTheme();
  const on = count > 0;
  return (
    <Pressable
      onPress={() => router.push('/filters')}
      hitSlop={{ top: 2, bottom: 2 }}
      accessibilityRole="button"
      accessibilityLabel={on ? `Filters, ${count} on` : 'Filters'}
      style={({ pressed }) => [
        styles.filterButton,
        on
          ? { backgroundColor: colors.accent, borderColor: colors.accent, opacity: pressed ? 0.85 : 1 }
          : { backgroundColor: pressed ? colors.surfaceRaised : colors.surface, borderColor: colors.border },
        on && styles.filterButtonOn,
      ]}>
      <Ionicons name="options-outline" size={19} color={on ? colors.onAccent : colors.accentText} />
      {on && <AppText style={[styles.filterCount, { color: colors.onAccent }]}>{count}</AppText>}
    </Pressable>
  );
}

/** The current sort, as a pill that opens the Sort sheet. */
function SortPill({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={{ top: 5, bottom: 5 }}
      accessibilityRole="button"
      accessibilityLabel={`Sort: ${label}`}
      accessibilityHint="Changes the order of the list"
      style={({ pressed }) => [
        styles.sortPill,
        { backgroundColor: pressed ? colors.surfaceRaised : colors.surface, borderColor: colors.border },
      ]}>
      <Ionicons name="swap-vertical" size={14} color={colors.accentText} />
      <AppText style={[styles.sortLabel, { color: colors.text }]} numberOfLines={1}>
        {label}
      </AppText>
      <Ionicons name="chevron-down" size={13} color={colors.textMuted} />
    </Pressable>
  );
}

/** The same filtered restaurants as the list, as pins with a row of cards for those in view. */
function MapOfRestaurants({ bottomInset, filtered }: { bottomInset: number; filtered: boolean }) {
  const filters = useRestaurantFilters();
  const places = useMapRestaurants(filters);
  // Unreviewed places come from Google, which is for signed-in people only.
  const signedIn = useAuth().session !== null;
  return (
    <RestaurantsMap
      restaurants={places.data}
      loading={places.isLoading}
      failed={places.isError}
      onRetry={() => places.refetch()}
      variant="carousel"
      showUnreviewed={signedIn && !filtered && !filters.name.trim()}
      bottomInset={bottomInset}
      countSuffix={filtered ? 'filtered' : undefined}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { paddingTop: spacing.lg, paddingBottom: spacing.xs, gap: spacing.md },
  mapHeader: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  filterButton: {
    minWidth: 44,
    height: 44,
    borderRadius: radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterButtonOn: { paddingHorizontal: spacing.md },
  filterCount: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 18, fontVariant: ['tabular-nums'] },
  bleed: { marginHorizontal: -spacing.lg },
  chips: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg },
  clearAll: { paddingHorizontal: spacing.xs, paddingVertical: spacing.sm },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  count: { flex: 1 },
  sortPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 34,
    maxWidth: 200,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  sortLabel: { flexShrink: 1, fontFamily: fonts.semibold, fontSize: 13, lineHeight: 17 },
  note: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  noteText: { flex: 1 },
  list: { paddingHorizontal: spacing.lg, gap: spacing.sm },
  footer: { padding: spacing.lg },
  moreError: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg },
});
