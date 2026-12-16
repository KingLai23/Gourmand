import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import type MapView from 'react-native-maps';
import Animated, { FadeInDown } from 'react-native-reanimated';
import Ionicons from '@expo/vector-icons/Ionicons';

import {
  isLimitError,
  searchedAreas,
  useFoundNearbyPlaces,
  useNearbyPlaces,
  useSelectPlace,
  type NearbyPlace,
} from '@/api/places';
import { useWatchlist } from '@/api/watchlist';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { RatingBadge } from '@/components/RatingBadge';
import { GroupMarker, ScoreMarker } from '@/components/map/ScoreMarker';
import { MAP_CONTROL_SIZE, ThemedMap } from '@/components/map/ThemedMap';
import { setMapArea, useMapArea, type MapArea } from '@/hooks/useMapArea';
import { getCurrentPoint } from '@/lib/location';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import type { RestaurantStats } from '@/types/models';
import {
  distanceMeters,
  formatDistance,
  inRegion,
  isSearched,
  movedFar,
  regionAround,
  regionFitting,
  searchRadiusFor,
  type LatLng,
  type Region,
} from '@/utils/geo';
import { fanOut, groupPins, isStacked, type MapPin, type MapSize, type PinGroup } from '@/utils/pinGroups';
import { uuidv4 } from '@/utils/uuid';

type Located = RestaurantStats & { id: string; lat: number; lng: number };
/** A pin on the map: a reviewed restaurant, or a Google place nobody has reviewed. */
type Pin = MapPin & ({ kind: 'reviewed'; place: Located } | { kind: 'new'; place: NearbyPlace });
/** A stacked group fanned out round its spot. Several can be open; all fold when the map zooms. */
type Fanned = { keys: string[]; spots: LatLng[] };
const located = (r: RestaurantStats): r is Located => r.id != null && r.lat != null && r.lng != null;

/** Where the map opens with no location and nothing to show: downtown Toronto, the app's home. */
const FALLBACK_REGION = regionAround({ lat: 43.6532, lng: -79.3832 }, 8);
const CARD_WIDTH = 280;
const CARD_GAP = spacing.sm;

type Props = {
  restaurants: RestaurantStats[] | undefined;
  loading: boolean;
  /** Loading failed: the count pill becomes a retry button. */
  failed?: boolean;
  onRetry?: () => void;
  /** "card": one card for the tapped pin (Home). "carousel": cards for every place in view (Restaurants). */
  variant: 'card' | 'carousel';
  /** Space the floating tab bar takes at the bottom. */
  bottomInset: number;
  /** For the count pill, e.g. "8+ only". */
  countSuffix?: string;
  /**
   * Also show restaurants nobody has reviewed yet (Google nearby search around the chosen area),
   * as plain pins you can tap to review. Off while searching or filtering by score.
   */
  showUnreviewed?: boolean;
};

/**
 * Reviewed restaurants as score pins, with a card (or a row of cards) for the one you tap; plus,
 * optionally, unreviewed places nearby as plain pins.
 */
export function RestaurantsMap({
  restaurants,
  loading,
  failed,
  onRetry,
  variant,
  bottomInset,
  countSuffix,
  showUnreviewed = false,
}: Props) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const queryClient = useQueryClient();
  const area = useMapArea();
  // Where this map was when it last closed, if the area hasn't changed since.
  const [memory] = useState(() => (remembered[variant]?.area === area ? remembered[variant] : undefined));
  const mapRef = useRef<MapView>(null);
  const listRef = useRef<FlatList<Located>>(null);
  const [region, setRegion] = useState<Region | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [checkedLocation, setCheckedLocation] = useState(area !== null);
  // Unreviewed places come from nearby searches, each one Google call returning up to 20 places,
  // best-known first, across the area on screen: the chosen area when it's picked, then wherever the
  // user taps "Search this area". Pins from earlier searches stay.
  const [nearbySearch, setNearbySearch] = useState<NearbySearch | null>(
    memory ? memory.search : area && searchAround(area),
  );
  const [pickedPlaceId, setPickedPlaceId] = useState<string | null>(null);
  const [areaSeen, setAreaSeen] = useState(area);
  if (area !== areaSeen) {
    setAreaSeen(area);
    setNearbySearch(area && searchAround(area));
    setPickedPlaceId(null);
  }

  const places = useMemo(() => (restaurants ?? []).filter(located), [restaurants]);
  const nearby = useNearbyPlaces(showUnreviewed ? (nearbySearch?.center ?? null) : null, {
    radius: nearbySearch?.radius,
    rank: 'popularity',
  });
  const found = useFoundNearbyPlaces(nearby.data);
  const watchlist = useWatchlist().data;
  // Watched places get a ribbon, matched by restaurant id (reviewed pins) or Google place id (the rest).
  const watched = useMemo(
    () =>
      new Set(
        (watchlist ?? []).flatMap((w) =>
          w.restaurant.google_place_id ? [w.restaurant.id, w.restaurant.google_place_id] : [w.restaurant.id],
        ),
      ),
    [watchlist],
  );
  const unreviewed = useMemo(() => {
    if (!showUnreviewed) return [];
    const reviewed = new Set(places.map((p) => p.google_place_id));
    // A watched place nobody has reviewed shows without needing a search: you chose it.
    const watchedNew = (watchlist ?? []).flatMap(({ restaurant: r, stats }): NearbyPlace[] =>
      !stats && r.google_place_id && r.lat != null && r.lng != null
        ? [{ placeId: r.google_place_id, name: r.name, address: r.address, lat: r.lat, lng: r.lng }]
        : [],
    );
    const seen = new Set<string>();
    return [...watchedNew, ...found].filter((p) => {
      if (reviewed.has(p.placeId) || seen.has(p.placeId)) return false;
      seen.add(p.placeId);
      return true;
    });
  }, [showUnreviewed, places, found, watchlist]);

  // The first time a map opens with no area chosen, centre on the user (asking once for location).
  // If they say no, the map fits the restaurants instead.
  useEffect(() => {
    if (checkedLocation) return;
    let cancelled = false;
    getCurrentPoint().then((result) => {
      if (cancelled) return;
      if (result.ok) setMapArea({ kind: 'me', label: 'Near me', ...result.point });
      setCheckedLocation(true);
    });
    return () => {
      cancelled = true;
    };
  }, [checkedLocation]);

  // Move when the user picks a new area (Near me, or a typed address).
  const lastArea = useRef(area);
  useEffect(() => {
    if (!area || area === lastArea.current) return;
    lastArea.current = area;
    mapRef.current?.animateToRegion(regionAround(area, 3), 450);
  }, [area]);

  // The map reads this only when it mounts, which waits until the location and the data are known.
  const initialRegion =
    memory?.region ?? (area ? regionAround(area, 3) : (regionFitting(places) ?? FALLBACK_REGION));

  // Remember the view and the last search, so leaving the map and coming back returns here.
  useEffect(() => {
    if (region) remembered[variant] = { area, region, search: nearbySearch };
  }, [variant, area, region, nearbySearch]);

  const inView = useMemo(() => {
    if (!region) return places;
    return places.filter((p) => inRegion(p, region));
  }, [places, region]);

  const [mapSize, setMapSize] = useState<MapSize | null>(null);
  const [fanned, setFanned] = useState<{ stacks: Fanned[]; latitudeDelta: number } | null>(null);
  const pins = useMemo<Pin[]>(
    () => [
      ...places.map((p): Pin => ({ key: p.id, lat: p.lat, lng: p.lng, score: p.avg_overall, kind: 'reviewed', place: p })),
      ...unreviewed.map((p): Pin => ({ key: `g-${p.placeId}`, lat: p.lat, lng: p.lng, score: null, kind: 'new', place: p })),
    ],
    [places, unreviewed],
  );
  // Pins that would overlap at this zoom become one group; the selected pin always stands alone, and
  // a fanned-out stack keeps its spread spots.
  const fannedPins = useMemo(
    () =>
      (fanned?.stacks ?? []).flatMap((stack) =>
        stack.keys.flatMap((k, i) => pins.filter((p) => p.key === k).map((p) => ({ pin: p, at: stack.spots[i] }))),
      ),
    [fanned, pins],
  );
  const groups = useMemo<PinGroup<Pin>[]>(() => {
    const spread = new Set(fanned?.stacks.flatMap((stack) => stack.keys));
    const rest = pins.filter((p) => !spread.has(p.key));
    const alone = new Set([selectedId ?? '', pickedPlaceId ? `g-${pickedPlaceId}` : '']);
    if (!region || !mapSize) return rest.map((p) => ({ key: p.key, lat: p.lat, lng: p.lng, members: [p], best: p.score }));
    return groupPins(rest, region, mapSize, { alone });
  }, [pins, region, mapSize, selectedId, pickedPlaceId, fanned]);

  const onRegionChange = (r: Region) => {
    setRegion(r);
    // Fanned-out stacks fold back once the zoom changes; small nudges keep them open.
    if (fanned && Math.abs(r.latitudeDelta - fanned.latitudeDelta) / fanned.latitudeDelta > 0.1) setFanned(null);
  };

  const openGroup = (g: PinGroup<Pin>) => {
    if (!region || !mapSize) return;
    if (isStacked(g)) {
      // Places in one building: zooming can't separate them, so spread them round the spot.
      const stack = { keys: g.members.map((m) => m.key), spots: fanOut(g, g.members.length, region, mapSize) };
      setFanned((open) => ({
        stacks: [...(open?.stacks ?? []), stack],
        latitudeDelta: open?.latitudeDelta ?? region.latitudeDelta,
      }));
      return;
    }
    // About two blocks across: enough to split the group while keeping the streets around it.
    const fit = regionFitting(g.members, 0.35);
    if (fit) mapRef.current?.animateToRegion(fit, 350);
  };

  const pinMarker = (pin: Pin, at?: LatLng) => {
    const point = at ?? pin;
    if (pin.kind === 'reviewed') {
      const p = pin.place;
      return (
        <ScoreMarker
          key={pin.key}
          point={point}
          score={p.avg_overall}
          selected={p.id === selectedId}
          watched={watched.has(p.id)}
          accessibilityLabel={`${p.name}, rated ${p.avg_overall?.toFixed(1) ?? 'not rated'}${watched.has(p.id) ? ', on your watchlist' : ''}${p.id === selectedId ? ', selected' : ''}`}
          onPress={() => select(p, 'pin')}
        />
      );
    }
    const p = pin.place;
    const isPicked = p.placeId === pickedPlaceId;
    return (
      <ScoreMarker
        key={pin.key}
        point={point}
        score={null}
        selected={isPicked}
        label={isPicked ? p.name : undefined}
        watched={watched.has(p.placeId)}
        accessibilityLabel={`${p.name}, not reviewed yet${watched.has(p.placeId) ? ', on your watchlist' : ''}${isPicked ? ', selected' : ''}`}
        onPress={() => {
          setSelectedId(null);
          setPickedPlaceId(p.placeId);
        }}
      />
    );
  };

  const unreviewedInView = region ? unreviewed.filter((p) => inRegion(p, region)) : unreviewed;
  const selected = places.find((p) => p.id === selectedId) ?? null;
  const picked = unreviewed.find((p) => p.placeId === pickedPlaceId) ?? null;
  const origin: LatLng | null = area?.kind === 'me' ? area : null;
  const movedAway = !!region && (!nearbySearch || movedFar(nearbySearch.center, region));
  // Any search this phone still holds results for counts, not just the latest, so going back to an
  // area searched earlier doesn't spend another search.
  const unsearched = !!region && !isSearched(region, searchedAreas(queryClient));
  // The one control for unreviewed places, under the top row: what the last search is doing, or
  // the button for a new one.
  const searchState: SearchState | null = !showUnreviewed
    ? null
    : nearby.isFetching
      ? 'searching'
      : nearby.isError && isLimitError(nearby.error)
        ? 'limit'
        : nearby.isError && !movedAway
          ? 'failed'
          : unsearched
            ? 'offer'
            : null;

  const searchHere = () => {
    if (!region) return;
    setNearbySearch({ center: { lat: region.latitude, lng: region.longitude }, radius: searchRadiusFor(region) });
    setPickedPlaceId(null);
  };

  const select = (p: Located, from: 'pin' | 'card') => {
    setSelectedId(p.id);
    setPickedPlaceId(null);
    if (variant === 'carousel' && from === 'pin') {
      const index = inView.findIndex((v) => v.id === p.id);
      if (index >= 0)
        listRef.current?.scrollToIndex({
          index,
          animated: true,
          viewPosition: 0.5,
        });
    }
    if (from === 'card')
      mapRef.current?.animateCamera({ center: { latitude: p.lat, longitude: p.lng } }, { duration: 300 });
  };

  const locate = async () => {
    setLocating(true);
    const result = await getCurrentPoint();
    setLocating(false);
    if (result.ok) setMapArea({ kind: 'me', label: 'Near me', ...result.point }); // the area effect moves the map
  };

  if (!checkedLocation || (loading && !area)) {
    return (
      <View style={[styles.flex, styles.center, { backgroundColor: colors.surfaceRaised }]}>
        <ActivityIndicator color={colors.accentText} />
      </View>
    );
  }

  const cardSpace = picked ? 110 : variant === 'carousel' ? (inView.length ? 110 : 0) : selected ? 110 : 0;
  const carousel = variant === 'carousel' && inView.length > 0 && !picked;
  const counting = loading;
  const countText = (() => {
    const parts: string[] = [];
    if (inView.length > 0) {
      parts.push(
        showUnreviewed ? `${inView.length} reviewed` : `${inView.length} ${inView.length === 1 ? 'place' : 'places'}`,
      );
    }
    if (unreviewedInView.length > 0) parts.push(`${unreviewedInView.length} not reviewed yet`);
    if (parts.length === 0) return showUnreviewed ? 'No restaurants found here' : 'No reviewed places here';
    if (countSuffix) parts.push(countSuffix);
    return parts.join(' · ');
  })();

  return (
    <View
      style={styles.flex}
      onLayout={(e) => setMapSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
      <ThemedMap
        ref={mapRef}
        style={styles.flex}
        initialRegion={initialRegion}
        onRegionChangeComplete={onRegionChange}
        onPress={() => {
          setFanned(null);
          setSelectedId(null);
          setPickedPlaceId(null);
        }}
        onLocate={locate}
        locating={locating}
        padding={{ top: 0, left: 0, right: 0, bottom: bottomInset + cardSpace }}
        accessibilityLabel={showUnreviewed ? 'Map of restaurants' : 'Map of reviewed restaurants'}
        overlay={
          <>
            {searchState && (
              <SearchControl
                state={searchState}
                onSearch={searchHere}
                onRetry={() => nearby.refetch()}
                maxWidth={width - spacing.lg * 2}
              />
            )}
            <View style={styles.topRow} pointerEvents="box-none">
              {failed && !loading ? (
                <Pressable
                  onPress={onRetry}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel="Couldn’t load restaurants. Try again."
                  style={[
                    styles.count,
                    styles.countRow,
                    { backgroundColor: colors.surface, borderColor: colors.danger },
                  ]}>
                  <Ionicons name="refresh" size={14} color={colors.danger} />
                  <AppText variant="caption">Couldn’t load places · Try again</AppText>
                </Pressable>
              ) : (
                <View
                  accessibilityLiveRegion="polite"
                  style={[styles.count, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  {counting ? (
                    <ActivityIndicator size="small" color={colors.accentText} />
                  ) : (
                    <AppText variant="caption" numberOfLines={1}>
                      {countText}
                    </AppText>
                  )}
                </View>
              )}
            </View>
          </>
        }>
        {fannedPins.map(({ pin, at }) => pinMarker(pin, at))}
        {groups.map((g) => {
          if (g.members.length === 1) return pinMarker(g.members[0]);
          const reviewedCount = g.members.filter((m) => m.kind === 'reviewed').length;
          const watchedCount = g.members.filter((m) =>
            watched.has(m.kind === 'reviewed' ? m.place.id : m.place.placeId),
          ).length;
          return (
            <GroupMarker
              key={`group-${g.key}`}
              point={g}
              count={g.members.length}
              best={g.best}
              watched={watchedCount > 0}
              accessibilityLabel={`${g.members.length} places here${reviewedCount ? `, ${reviewedCount} reviewed, best ${g.best?.toFixed(1)}` : ''}${watchedCount ? `, ${watchedCount} on your watchlist` : ''}. ${isStacked(g) ? 'Show them all.' : 'Zoom in.'}`}
              onPress={() => openGroup(g)}
            />
          );
        })}
      </ThemedMap>

      {picked && (
        <Animated.View
          key={picked.placeId}
          entering={FadeInDown.duration(200)}
          style={[styles.bottom, { bottom: bottomInset }]}
          pointerEvents="box-none">
          <UnreviewedCard place={picked} origin={origin} width={width - spacing.lg * 2} />
        </Animated.View>
      )}

      {variant === 'card' && selected && (
        <Animated.View
          key={selected.id}
          entering={FadeInDown.duration(200)}
          style={[styles.bottom, { bottom: bottomInset }]}
          pointerEvents="box-none">
          <PlaceCard place={selected} origin={origin} width={width - spacing.lg * 2} highlighted={false} />
        </Animated.View>
      )}

      {carousel && (
        <View style={[styles.bottom, { bottom: bottomInset }]} pointerEvents="box-none">
          <FlatList
            ref={listRef}
            horizontal
            data={inView}
            keyExtractor={(p) => p.id}
            showsHorizontalScrollIndicator={false}
            snapToInterval={CARD_WIDTH + CARD_GAP}
            decelerationRate="fast"
            contentContainerStyle={styles.carousel}
            getItemLayout={(_, index) => ({
              length: CARD_WIDTH + CARD_GAP,
              offset: (CARD_WIDTH + CARD_GAP) * index,
              index,
            })}
            onMomentumScrollEnd={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
              const index = Math.round(e.nativeEvent.contentOffset.x / (CARD_WIDTH + CARD_GAP));
              const p = inView[index];
              if (p && p.id !== selectedId) select(p, 'card');
            }}
            renderItem={({ item }) => (
              <PlaceCard place={item} origin={origin} width={CARD_WIDTH} highlighted={item.id === selectedId} />
            )}
          />
        </View>
      )}
    </View>
  );
}

type NearbySearch = { center: LatLng; radius: number };

/**
 * Each map's last view and search, for the app session: the Home and Restaurants maps close when
 * you switch to the list or leave the tab, and reopen where they were unless the area has changed.
 */
const remembered: Partial<Record<Props['variant'], { area: MapArea | null; region: Region; search: NearbySearch | null }>> =
  {};

/** The search that covers the map as it first opens on an area. */
const searchAround = (center: LatLng): NearbySearch => ({ center, radius: searchRadiusFor(regionAround(center, 3)) });

type SearchState = 'offer' | 'searching' | 'failed' | 'limit';

/**
 * The pill under the top row for finding unreviewed places: "Search this area" once the map has
 * moved, then what that search is doing. A failed search offers a retry; the daily limit says so
 * plainly instead of leaving the map quietly empty.
 */
function SearchControl({
  state,
  onSearch,
  onRetry,
  maxWidth,
}: {
  state: SearchState;
  onSearch: () => void;
  onRetry: () => void;
  maxWidth: number;
}) {
  const { colors } = useTheme();
  const content = {
    offer: { icon: 'search', text: 'Search this area', color: colors.accentText, onPress: onSearch },
    searching: { icon: null, text: 'Searching this area…', color: colors.accentText, onPress: undefined },
    failed: { icon: 'refresh', text: 'Couldn’t search here · Try again', color: colors.danger, onPress: onRetry },
    limit: { icon: 'time-outline', text: 'Daily search limit reached', color: colors.textMuted, onPress: undefined },
  }[state] as { icon: keyof typeof Ionicons.glyphMap | null; text: string; color: string; onPress?: () => void };

  return (
    <Pressable
      onPress={content.onPress}
      disabled={!content.onPress}
      hitSlop={6}
      accessibilityRole={content.onPress ? 'button' : 'text'}
      accessibilityLiveRegion="polite"
      accessibilityState={{ busy: state === 'searching' }}
      accessibilityHint={state === 'limit' ? 'More searches are available tomorrow.' : undefined}
      style={({ pressed }) => [
        styles.searchHere,
        {
          maxWidth,
          backgroundColor: pressed ? colors.surfaceRaised : colors.surface,
          borderColor: state === 'failed' ? colors.danger : colors.border,
        },
      ]}>
      {content.icon ? (
        <Ionicons name={content.icon} size={14} color={content.color} />
      ) : (
        <ActivityIndicator size="small" color={content.color} />
      )}
      <AppText
        variant="label"
        numberOfLines={1}
        style={[styles.searchHereText, state === 'limit' && { color: colors.textSecondary }]}>
        {content.text}
      </AppText>
    </Pressable>
  );
}

/** A place nobody has reviewed: where it is, and a button that starts a review of it. */
function UnreviewedCard({ place, origin, width }: { place: NearbyPlace; origin: LatLng | null; width: number }) {
  const { colors } = useTheme();
  const save = useSelectPlace();
  const where = [origin ? `${formatDistance(distanceMeters(origin, place))} away` : null, place.address]
    .filter(Boolean)
    .join(' · ');
  const review = () =>
    save.mutate(
      { placeId: place.placeId, sessionToken: uuidv4() },
      { onSuccess: (r) => router.push({ pathname: '/review/new', params: { restaurantId: r.id } }) },
    );
  return (
    <View style={[styles.card, { width, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 2 }]}>
      <View style={styles.flex}>
        <AppText variant="subheading" numberOfLines={1}>
          {place.name}
        </AppText>
        {where.length > 0 && (
          <AppText variant="caption" color="textSecondary" numberOfLines={1}>
            {where}
          </AppText>
        )}
        {save.error ? (
          <AppText variant="caption" color="danger" accessibilityRole="alert" numberOfLines={2}>
            {save.error.message}
          </AppText>
        ) : (
          <AppText variant="caption" color="textMuted">
            Not reviewed yet
          </AppText>
        )}
      </View>
      <Button label="Review it" icon="add" compact loading={save.isPending} onPress={review} />
    </View>
  );
}

function PlaceCard({
  place,
  origin,
  width,
  highlighted,
}: {
  place: Located;
  origin: LatLng | null;
  width: number;
  highlighted: boolean;
}) {
  const { colors } = useTheme();
  const where = [place.city, origin ? `${formatDistance(distanceMeters(origin, place))} away` : null]
    .filter(Boolean)
    .join(' · ');
  const count = place.review_count ?? 0;
  return (
    <Pressable
      onPress={() => router.push(`/restaurant/${place.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`${place.name}, ${where}, ${count} reviews. Open restaurant.`}
      style={({ pressed }) => [
        styles.card,
        {
          width,
          backgroundColor: pressed ? colors.surfaceRaised : colors.surface,
          borderColor: highlighted ? colors.accent : colors.border,
          borderWidth: 2, // the same width either way, so selecting doesn't shift the card
        },
      ]}>
      <View style={styles.flex}>
        <AppText variant="subheading" numberOfLines={1}>
          {place.name}
        </AppText>
        {where.length > 0 && (
          <AppText variant="caption" color="textSecondary" numberOfLines={1}>
            {where}
          </AppText>
        )}
        <AppText variant="caption" color="textMuted">
          {count} {count === 1 ? 'review' : 'reviews'}
        </AppText>
      </View>
      <RatingBadge value={place.avg_overall} size="md" />
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  // The count pill shares the top edge with the locate button: centred on it, never running under it.
  topRow: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.md,
    right: spacing.md + MAP_CONTROL_SIZE + spacing.sm,
    height: MAP_CONTROL_SIZE,
    flexDirection: 'row',
    alignItems: 'center',
  },
  count: {
    flexShrink: 1,
    minHeight: 30,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  countRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  searchHere: {
    position: 'absolute',
    top: spacing.md + MAP_CONTROL_SIZE + spacing.sm,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  searchHereText: { fontSize: 13, lineHeight: 17 },
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingBottom: spacing.sm,
    alignItems: 'center',
  },
  carousel: { paddingHorizontal: spacing.lg, gap: CARD_GAP },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
});
