import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import type MapView from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useMapRestaurants, useRestaurant, useRestaurantStats } from '@/api/restaurants';
import { useWatchedIds } from '@/api/watchlist';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { RatingBadge } from '@/components/RatingBadge';
import { PinLayer, type LayerPin } from '@/components/map/PinLayer';
import { ThemedMap } from '@/components/map/ThemedMap';
import { useCopyText } from '@/hooks/useCopyText';
import { setMapArea } from '@/hooks/useMapArea';
import { setShowMap } from '@/hooks/useMapView';
import { getCurrentPoint } from '@/lib/location';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import { distanceMeters, formatDistance, regionAround, type LatLng } from '@/utils/geo';
import { mapsUrl } from '@/utils/maps';
import { DEFAULT_FILTERS } from '@/utils/restaurantFilters';

/** One restaurant on Gourmand's own map, with its address to copy and a way out to directions. */
export default function RestaurantMapScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const restaurant = useRestaurant(id);
  const stats = useRestaurantStats(id);
  // Other reviewed places, so the neighbourhood reads as Gourmand's map and not a blank one.
  const others = useMapRestaurants(DEFAULT_FILTERS);
  const watched = useWatchedIds();
  const mapRef = useRef<MapView>(null);
  const [me, setMe] = useState<LatLng | null>(null);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState<string | null>(null);
  const { copied, copy } = useCopyText();

  const place = restaurant.data;
  if (restaurant.isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.accentText} />
      </View>
    );
  }
  if (!place || place.lat == null || place.lng == null) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <EmptyState
          icon="map-outline"
          title="No location for this place"
          message={restaurant.error?.message ?? 'Google didn’t give this restaurant a position on the map.'}
          action={<Button label="Go back" variant="secondary" onPress={() => router.back()} />}
        />
      </View>
    );
  }

  const point = { lat: place.lat, lng: place.lng };
  const score = stats.data?.avg_overall ?? null;
  const onList = (id: string) => (watched.has(id) ? ', on your watchlist' : '');
  const pins: LayerPin[] = [
    ...(others.data ?? []).flatMap((r): LayerPin[] =>
      r.id && r.id !== place.id && r.lat != null && r.lng != null
        ? [
            {
              key: r.id,
              lat: r.lat,
              lng: r.lng,
              score: r.avg_overall,
              watched: watched.has(r.id),
              accessibilityLabel: `${r.name}, rated ${r.avg_overall?.toFixed(1)}${onList(r.id)}. Open restaurant.`,
              onPress: () => router.replace(`/restaurant/${r.id}`),
            },
          ]
        : [],
    ),
    {
      key: place.id,
      ...point,
      score,
      selected: true,
      label: place.name,
      watched: watched.has(place.id),
      accessibilityLabel: `${place.name}${onList(place.id)}`,
      onPress: () => {},
    },
  ];

  // Show both you and the restaurant, so the distance makes sense at a glance.
  const locate = async () => {
    setLocating(true);
    setLocateError(null);
    const result = await getCurrentPoint();
    setLocating(false);
    if (!result.ok) {
      setLocateError(result.message);
      return;
    }
    setMe(result.point);
    mapRef.current?.fitToCoordinates(
      [
        { latitude: point.lat, longitude: point.lng },
        { latitude: result.point.lat, longitude: result.point.lng },
      ],
      { edgePadding: { top: 120, right: 60, bottom: 260, left: 60 }, animated: true },
    );
  };

  // This map shows one place; browsing the area happens on the Restaurants map, so hand over to it:
  // centred here, with this page and its map closed rather than stacked under it.
  const explore = () => {
    setMapArea({ kind: 'place', label: place.name, ...point }, { remember: false });
    setShowMap('restaurants', true);
    router.dismissTo('/restaurants');
  };

  const directions = () =>
    Linking.openURL(mapsUrl(place, Platform.OS)).catch(() => {
      /* No maps app or browser available: nothing useful to do. */
    });

  return (
    <View style={styles.flex}>
      <Stack.Screen options={{ title: place.name }} />
      <ThemedMap
        ref={mapRef}
        style={styles.flex}
        initialRegion={regionAround(point, 1.2)}
        onLocate={locate}
        locating={locating}
        padding={{ top: 0, left: 0, right: 0, bottom: 200 }}
        accessibilityLabel={`Map showing ${place.name}`}>
        <PinLayer pins={pins} />
      </ThemedMap>

      <View
        style={[
          styles.card,
          { bottom: insets.bottom + spacing.lg, backgroundColor: colors.surface, borderColor: colors.border },
        ]}>
        <View style={styles.titleRow}>
          <View style={styles.flex}>
            <AppText variant="subheading" numberOfLines={2}>
              {place.name}
            </AppText>
            {me && (
              <AppText variant="caption" color="textMuted">
                {formatDistance(distanceMeters(me, point))} from you
              </AppText>
            )}
          </View>
          {score != null && <RatingBadge value={score} size="md" />}
        </View>

        {place.address && (
          <Pressable
            onPress={() => copy(place.address!, 'Address copied')}
            accessibilityRole="button"
            accessibilityLabel={`${place.address}. Copy address`}
            style={({ pressed }) => [
              styles.address,
              { backgroundColor: pressed ? colors.surfaceRaised : colors.background, borderColor: colors.border },
            ]}>
            <Ionicons name="location-outline" size={16} color={colors.accentText} />
            <AppText variant="label" color="textSecondary" style={styles.flex} selectable>
              {place.address}
            </AppText>
          </Pressable>
        )}

        {locateError && (
          <AppText variant="caption" color="danger" accessibilityRole="alert">
            {locateError}
          </AppText>
        )}

        <View style={styles.actions}>
          {place.address && (
            <View style={styles.flex}>
              <Button
                label={copied ? 'Copied' : 'Copy address'}
                icon={copied ? 'checkmark' : 'copy-outline'}
                variant="secondary"
                compact
                onPress={() => copy(place.address!, 'Address copied')}
              />
            </View>
          )}
          <View style={styles.flex}>
            <Button label="Directions" icon="navigate-outline" compact onPress={directions} />
          </View>
        </View>

        <Pressable
          onPress={explore}
          hitSlop={4}
          accessibilityRole="button"
          accessibilityHint="Opens the Restaurants map around this place"
          style={({ pressed }) => [styles.explore, pressed && styles.pressed]}>
          <Ionicons name="compass-outline" size={18} color={colors.accentText} />
          <AppText variant="label" style={{ color: colors.accentText }}>
            Explore nearby
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  card: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  address: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  actions: { flexDirection: 'row', gap: spacing.sm },
  // A quiet link under the buttons: a way onward, not a rival to Directions.
  explore: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 44,
    marginTop: -spacing.sm,
  },
  pressed: { opacity: 0.6 },
});
