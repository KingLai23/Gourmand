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
  useFoundNearbyPlaces,
  useNearbyPlaces,
  useSelectPlace,
  type NearbyPlace,
} from '@/api/places';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { RatingBadge } from '@/components/RatingBadge';
import { ScoreMarker } from '@/components/map/ScoreMarker';
import { MAP_CONTROL_SIZE, ThemedMap } from '@/components/map/ThemedMap';
import { setMapArea, useMapArea } from '@/hooks/useMapArea';
import { getCurrentPoint } from '@/lib/location';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import type { RestaurantStats } from '@/types/models';
import {
  distanceMeters,
  formatDistance,
  inRegion,
  movedFar,
  regionAround,
  regionFitting,
  searchRadiusFor,
  type LatLng,
  type Region,
} from '@/utils/geo';
import { uuidv4 } from '@/utils/uuid';

type Located = RestaurantStats & { id: string; lat: number; lng: number };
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
  const area = useMapArea();
  const mapRef = useRef<MapView>(null);
  const listRef = useRef<FlatList<Located>>(null);
  const [region, setRegion] = useState<Region | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [checkedLocation, setCheckedLocation] = useState(area !== null);
  // Unreviewed places come from nearby searches, each one Google call returning up to 20 places,
  // best-known first, across the area on screen: the chosen area when it's picked, then wherever the
  // user taps "Search this area". Pins from earlier searches stay.
  const [nearbySearch, setNearbySearch] = useState<NearbySearch | null>(area && searchAround(area));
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
  const unreviewed = useMemo(() => {
    if (!showUnreviewed) return [];
    const reviewed = new Set(places.map((p) => p.google_place_id));
    return found.filter((p) => !reviewed.has(p.placeId));
  }, [showUnreviewed, places, found]);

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
  const initialRegion = area ? regionAround(area, 3) : (regionFitting(places) ?? FALLBACK_REGION);

  const inView = useMemo(() => {
    if (!region) return places;
    return places.filter((p) => inRegion(p, region));
  }, [places, region]);

  const unreviewedInView = region ? unreviewed.filter((p) => inRegion(p, region)) : unreviewed;
  const selected = places.find((p) => p.id === selectedId) ?? null;
  const picked = unreviewed.find((p) => p.placeId === pickedPlaceId) ?? null;
  const origin: LatLng | null = area?.kind === 'me' ? area : null;
  const movedAway = !!region && (!nearbySearch || movedFar(nearbySearch.center, region));
  // The one control for unreviewed places, under the top row: what the last search is doing, or
  // the button for a new one.
  const searchState: SearchState | null = !showUnreviewed
    ? null
    : nearby.isFetching
      ? 'searching'
      : nearby.isError && isLimitError(nearby.error)
        ? 'limit'
        : movedAway
          ? 'offer'
          : nearby.isError
            ? 'failed'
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
    <View style={styles.flex}>
      <ThemedMap
        ref={mapRef}
        style={styles.flex}
        initialRegion={initialRegion}
        onRegionChangeComplete={setRegion}
        onPress={() => {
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
        {unreviewed.map((p) => (
          <ScoreMarker
            key={`g-${p.placeId}`}
            point={p}
            score={null}
            selected={p.placeId === pickedPlaceId}
            label={p.placeId === pickedPlaceId ? p.name : undefined}
            accessibilityLabel={`${p.name}, not reviewed yet${p.placeId === pickedPlaceId ? ', selected' : ''}`}
            onPress={() => {
              setSelectedId(null);
              setPickedPlaceId(p.placeId);
            }}
          />
        ))}
        {places.map((p) => (
          <ScoreMarker
            key={p.id}
            point={p}
            score={p.avg_overall}
            selected={p.id === selectedId}
            accessibilityLabel={`${p.name}, rated ${p.avg_overall?.toFixed(1) ?? 'not rated'}${p.id === selectedId ? ', selected' : ''}`}
            onPress={() => select(p, 'pin')}
          />
        ))}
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
