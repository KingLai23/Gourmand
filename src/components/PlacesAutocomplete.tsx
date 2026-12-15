import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import type MapView from 'react-native-maps';
import Ionicons from '@expo/vector-icons/Ionicons';

import {
  useNearbyPlaces,
  usePlaceSearch,
  useScoresForPlaces,
  useSelectPlace,
  type NearbyPlace,
} from '@/api/places';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { AreaChips } from '@/components/map/AreaChips';
import { MapToggleButton } from '@/components/map/MapToggleButton';
import { ScoreMarker } from '@/components/map/ScoreMarker';
import { ThemedMap } from '@/components/map/ThemedMap';
import { SearchBar } from '@/components/SearchBar';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { setMapArea, useMapArea } from '@/hooks/useMapArea';
import { getCurrentPoint } from '@/lib/location';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import type { Restaurant } from '@/types/models';
import { distanceMeters, formatDistance, movedFar, regionAround, type LatLng, type Region } from '@/utils/geo';
import { combinePlaceResults } from '@/utils/placeMatch';
import { uuidv4 } from '@/utils/uuid';

type Props = {
  selected: Restaurant | null;
  onSelect: (restaurant: Restaurant | null) => void;
  /** The restaurant can't be changed (editing a review, or reviewing from a restaurant page). */
  locked?: boolean;
  initialQuery?: string;
  error?: string;
};

const MAP_HEIGHT = 260;
const NEARBY_ROWS = 6;

/**
 * Pick the restaurant for a review: search Google Places by name, or pick from a map of places near
 * you (or near an address you type). Picking one saves it and returns the restaurants row.
 */
export function PlacesAutocomplete({ selected, onSelect, locked, initialQuery = '', error }: Props) {
  const { colors } = useTheme();
  const area = useMapArea();
  const [query, setQuery] = useState(initialQuery);
  // One Google billing session per search: autocomplete requests, then a single details request.
  const [sessionToken, setSessionToken] = useState(uuidv4);
  const debounced = useDebouncedValue(query, 300);
  const typing = debounced.trim().length >= 2;
  const [showMap, setShowMap] = useState(!initialQuery);
  const [searchCenter, setSearchCenter] = useState<LatLng | null>(null);
  const [region, setRegion] = useState<Region | null>(null);
  const [candidateId, setCandidateId] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const mapRef = useRef<MapView>(null);

  const center = searchCenter ?? area;
  const search = usePlaceSearch(debounced, sessionToken, { near: center });
  // The places around the area: for the map, and while typing to put matching ones first (see
  // combinePlaceResults). One request per area, cached.
  const nearby = useNearbyPlaces((showMap || typing) && !selected ? center : null);
  const places = useMemo(() => nearby.data ?? [], [nearby.data]);
  const results = useMemo(
    () => (typing ? combinePlaceResults(debounced, places, search.data ?? [], center) : []),
    [typing, debounced, places, search.data, center],
  );
  const scores = useScoresForPlaces(places.map((p) => p.placeId));
  const select = useSelectPlace();

  // With no area yet, find the user (asking once for location) as soon as the map opens or a search
  // starts, so the search can stay local. A fix can take a few seconds; it is kept even if the map
  // closes meanwhile, and only dropped when the form itself goes away.
  // `locationRequested` guards the one automatic request; `askedForLocation` drives what is shown.
  const locationRequested = useRef(area !== null);
  const [askedForLocation, setAskedForLocation] = useState(area !== null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const mounted = useRef(true);
  useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );
  const wantsLocation = showMap || typing;
  useEffect(() => {
    if (locationRequested.current || !wantsLocation || selected || locked) return;
    locationRequested.current = true;
    getCurrentPoint().then((result) => {
      if (!mounted.current) return;
      if (result.ok) setMapArea({ kind: 'me', label: 'Near me', ...result.point });
      setAskedForLocation(true);
    });
  }, [wantsLocation, selected, locked]);

  // A new area (Near me, or a typed address) moves the map and searches there.
  const lastArea = useRef(area);
  useEffect(() => {
    if (!area || area === lastArea.current) return;
    lastArea.current = area;
    setSearchCenter(null);
    setCandidateId(null);
    mapRef.current?.animateToRegion(regionAround(area, 1.6), 400);
  }, [area]);

  const choose = (placeId: string) =>
    select.mutate(
      { placeId, sessionToken },
      {
        onSuccess: (restaurant) => {
          setSessionToken(uuidv4()); // the details call ends the session
          setCandidateId(null);
          onSelect(restaurant);
        },
      },
    );

  if (selected) {
    return (
      <View style={[styles.selected, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Ionicons name="restaurant" size={22} color={colors.accentText} />
        <View style={styles.flex}>
          <AppText variant="label" numberOfLines={1}>
            {selected.name}
          </AppText>
          {selected.address && (
            <AppText variant="caption" color="textSecondary" numberOfLines={2}>
              {selected.address}
            </AppText>
          )}
        </View>
        {!locked && (
          <Pressable
            onPress={() => {
              onSelect(null);
              setQuery('');
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Choose a different restaurant">
            <AppText variant="label" style={{ color: colors.accentText }}>
              Change
            </AppText>
          </Pressable>
        )}
      </View>
    );
  }

  const message = select.error?.message ?? search.error?.message ?? nearby.error?.message ?? error;
  const candidate = places.find((p) => p.placeId === candidateId) ?? null;
  const showSearchHere = !!center && !!region && movedFar(center, region);
  const distanceTo = (p: NearbyPlace) => (center ? formatDistance(distanceMeters(center, p)) : null);

  const locate = async () => {
    setLocating(true);
    setLocationError(null);
    const result = await getCurrentPoint();
    if (!mounted.current) return;
    setLocating(false);
    if (result.ok) setMapArea({ kind: 'me', label: 'Near me', ...result.point });
    else setLocationError(result.message);
  };

  const searchHere = () => {
    if (!region) return;
    setSearchCenter({ lat: region.latitude, lng: region.longitude });
    setCandidateId(null);
  };

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <SearchBar value={query} onChangeText={setQuery} placeholder="Search for a restaurant" />
        <MapToggleButton showingMap={showMap} onToggle={() => setShowMap((v) => !v)} />
      </View>

      {showMap && <AreaChips prefix="Near" />}

      {showMap && center && (
        <ThemedMap
          ref={mapRef}
          style={[styles.map, { borderColor: colors.border }]}
          initialRegion={regionAround(center, 1.6)}
          onRegionChangeComplete={setRegion}
          onPress={() => setCandidateId(null)}
          onLocate={locate}
          locating={locating}
          accessibilityLabel="Map of restaurants nearby"
          overlay={
            <>
              {showSearchHere && (
                <Pressable
                  onPress={searchHere}
                  hitSlop={6}
                  accessibilityRole="button"
                  style={[styles.searchHere, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Ionicons name="search" size={14} color={colors.accentText} />
                  <AppText variant="label" style={styles.searchHereText}>
                    Search this area
                  </AppText>
                </Pressable>
              )}
              {nearby.isFetching && (
                <View style={[styles.mapSpinner, { backgroundColor: colors.surface }]}>
                  <ActivityIndicator size="small" color={colors.accentText} />
                </View>
              )}
            </>
          }>
          {places.map((p) => {
            const stats = scores.data?.get(p.placeId);
            return (
              <ScoreMarker
                key={p.placeId}
                point={p}
                score={stats?.avg_overall ?? null}
                selected={p.placeId === candidateId}
                label={p.placeId === candidateId ? p.name : undefined}
                accessibilityLabel={
                  stats?.avg_overall != null
                    ? `${p.name}, rated ${stats.avg_overall.toFixed(1)} on Gourmand`
                    : `${p.name}, not reviewed on Gourmand yet`
                }
                onPress={() => setCandidateId(p.placeId)}
              />
            );
          })}
        </ThemedMap>
      )}

      {showMap && !center && askedForLocation && (
        <View style={[styles.map, styles.mapEmpty, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          <Ionicons name="map-outline" size={26} color={colors.textMuted} />
          <AppText variant="caption" color="textSecondary" style={styles.centerText}>
            Use your location or search for an address to see restaurants on the map.
          </AppText>
        </View>
      )}

      {candidate && !typing && (
        <View style={[styles.candidate, { backgroundColor: colors.surface, borderColor: colors.accent }]}>
          <View style={styles.flex}>
            <AppText variant="label" numberOfLines={1}>
              {candidate.name}
            </AppText>
            <AppText variant="caption" color="textSecondary" numberOfLines={1}>
              {[distanceTo(candidate), candidate.address].filter(Boolean).join(' · ')}
            </AppText>
          </View>
          <Button label="Choose" compact loading={select.isPending} onPress={() => choose(candidate.placeId)} />
        </View>
      )}

      {(search.isFetching || select.isPending) && <ActivityIndicator color={colors.accentText} />}

      {message && (
        <AppText variant="caption" color="danger" accessibilityRole="alert">
          {message}
        </AppText>
      )}

      {typing && !search.isFetching && !search.isError && !nearby.isFetching && results.length === 0 && (
        <AppText variant="caption" color="textMuted">
          No places found. Try the name and the neighbourhood or city.
        </AppText>
      )}

      {/* Without an area the search can't stay local: Google then guesses from our server's location. */}
      {typing && !center && (
        <View style={styles.noArea}>
          <AppText variant="caption" color="textMuted" style={styles.noAreaText}>
            {locationError ?? 'Results aren’t limited to your area yet.'}
          </AppText>
          <Button label="Use my location" icon="locate-outline" variant="secondary" compact loading={locating} onPress={locate} />
        </View>
      )}

      {typing && results.length > 0 && (
        <View style={[styles.results, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          {results.map((r, i) => (
            <PlaceRow
              key={r.placeId}
              first={i === 0}
              name={r.name}
              detail={r.detail}
              trailing={r.distanceMeters ? formatDistance(r.distanceMeters) : null}
              disabled={select.isPending}
              onPress={() => choose(r.placeId)}
            />
          ))}
        </View>
      )}

      {showMap && !typing && places.length > 0 && (
        <View style={[styles.results, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          <AppText variant="overline" color="textSecondary" style={styles.listTitle}>
            Nearby · tap to pick
          </AppText>
          {places.slice(0, NEARBY_ROWS).map((p) => (
            <PlaceRow
              key={p.placeId}
              name={p.name}
              detail={p.address}
              trailing={distanceTo(p)}
              highlighted={p.placeId === candidateId}
              disabled={select.isPending}
              onPress={() => choose(p.placeId)}
            />
          ))}
        </View>
      )}

      {showMap && !typing && nearby.isSuccess && places.length === 0 && (
        <AppText variant="caption" color="textMuted">
          No restaurants found right around here. Move the map, or search by name.
        </AppText>
      )}

      {/* Google requires attribution when showing Places results. */}
      {(results.length > 0 || places.length > 0) && (
        <AppText variant="caption" color="textMuted" style={styles.attribution}>
          Powered by Google
        </AppText>
      )}
    </View>
  );
}

function PlaceRow({
  name,
  detail,
  trailing,
  first = false,
  highlighted = false,
  disabled,
  onPress,
}: {
  name: string;
  detail: string | null;
  trailing?: string | null;
  first?: boolean;
  highlighted?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[name, detail, trailing].filter(Boolean).join(', ')}
      style={({ pressed }) => [
        styles.result,
        !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
        { backgroundColor: pressed ? colors.surfaceRaised : highlighted ? colors.background : 'transparent' },
      ]}>
      <Ionicons
        name={highlighted ? 'checkmark-circle' : 'location-outline'}
        size={18}
        color={highlighted ? colors.accentText : colors.textMuted}
      />
      <View style={styles.flex}>
        <AppText variant="label" numberOfLines={1}>
          {name}
        </AppText>
        {detail && (
          <AppText variant="caption" color="textSecondary" numberOfLines={1}>
            {detail}
          </AppText>
        )}
      </View>
      {trailing && (
        <AppText variant="caption" color="textMuted">
          {trailing}
        </AppText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  noArea: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  noAreaText: { flex: 1 },
  container: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  selected: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  map: { height: MAP_HEIGHT, borderRadius: radius.lg, borderWidth: 1 },
  mapEmpty: { alignItems: 'center', justifyContent: 'center', gap: spacing.sm, padding: spacing.xl },
  centerText: { textAlign: 'center' },
  searchHere: {
    position: 'absolute',
    top: 12,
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
  mapSpinner: {
    position: 'absolute',
    left: 12,
    top: 12,
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  candidate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 2,
  },
  results: { borderRadius: radius.lg, borderWidth: 1, overflow: 'hidden' },
  listTitle: { paddingHorizontal: spacing.md, paddingTop: spacing.md, paddingBottom: spacing.xs },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  attribution: { textAlign: 'right' },
});
