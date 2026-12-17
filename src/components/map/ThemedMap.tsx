import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import MapView, { type EdgePadding, type MapStyleElement } from 'react-native-maps';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useTheme } from '@/theme/ThemeProvider';
import { lightColors, radius } from '@/theme/tokens';
import type { Region } from '@/utils/geo';
import type { MapSize } from '@/utils/pinGroups';

/**
 * What layers drawn on a map (`PinLayer`) need from it: what it shows, how big it is, a way to
 * move it, and word of taps on the map itself. Provided by every `ThemedMap`.
 */
export type MapViewport = {
  /** The visible region, from the initial one until the map first settles. */
  region: Region;
  /** The map's size on screen; null until it is laid out. */
  size: MapSize | null;
  animateToRegion: (region: Region, durationMs: number) => void;
  /** Calls `listener` on each tap on the map (not on a pin). Returns the unsubscribe. */
  onMapPress: (listener: () => void) => () => void;
};

const MapViewportContext = createContext<MapViewport | null>(null);

/** The map a layer sits on. Only for components rendered inside a `ThemedMap`. */
export function useMapViewport(): MapViewport {
  const viewport = useContext(MapViewportContext);
  if (!viewport) throw new Error('useMapViewport must be used inside a ThemedMap');
  return viewport;
}

/**
 * Google's own business pins would compete with ours, so they're hidden (Android uses Google Maps;
 * iOS uses Apple Maps, where showsPointsOfInterests does the same).
 */
const HIDE_BUSINESSES: MapStyleElement[] = [
  { featureType: 'poi.business', stylers: [{ visibility: 'off' }] },
  {
    featureType: 'poi',
    elementType: 'labels.icon',
    stylers: [{ visibility: 'off' }],
  },
];

/** A warm dark map to sit under the dark theme (Android only; Apple Maps has its own dark mode). */
const DARK_STYLE: MapStyleElement[] = [
  { elementType: 'geometry', stylers: [{ color: '#1c1a18' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#a0968b' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#141312' }] },
  {
    featureType: 'administrative',
    elementType: 'geometry',
    stylers: [{ color: '#34302d' }],
  },
  // Buildings clearly lighter than the land, with an edge, so blocks read as in the light map;
  // roads lighter again, so streets still lead.
  {
    featureType: 'landscape.man_made',
    elementType: 'geometry.fill',
    stylers: [{ color: '#2a2623' }],
  },
  {
    featureType: 'landscape.man_made',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#38332f' }],
  },
  {
    featureType: 'poi',
    elementType: 'geometry',
    stylers: [{ color: '#22201d' }],
  },
  {
    featureType: 'poi.park',
    elementType: 'geometry',
    stylers: [{ color: '#1d261c' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry',
    stylers: [{ color: '#3a3531' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#1e1c1a' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry',
    stylers: [{ color: '#4a423b' }],
  },
  {
    featureType: 'transit',
    elementType: 'geometry',
    stylers: [{ color: '#262320' }],
  },
  {
    featureType: 'water',
    elementType: 'geometry',
    stylers: [{ color: '#13222a' }],
  },
  {
    featureType: 'water',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#5c6f78' }],
  },
  ...HIDE_BUSINESSES,
];

/**
 * A warm paper map to sit under the light theme (Android only; Apple Maps can't be restyled). Land
 * sits between the page and its raised surfaces, so cards and score pins lift off it; parks and
 * water are muted so they never compete with the green and amber pins; highways keep a warm tan,
 * because they decide how far a place really is on foot. Map-only shades are written out; the
 * rest come from the light theme.
 */
const LIGHT_STYLE: MapStyleElement[] = [
  { elementType: 'geometry', stylers: [{ color: '#F3E8D8' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: lightColors.textMuted }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: lightColors.background }] },
  {
    featureType: 'administrative',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#D8C6AE' }],
  },
  {
    featureType: 'administrative.land_parcel',
    stylers: [{ visibility: 'off' }],
  },
  {
    featureType: 'landscape.man_made',
    elementType: 'geometry',
    stylers: [{ color: '#EEE1CE' }],
  },
  {
    featureType: 'poi',
    elementType: 'geometry',
    stylers: [{ color: '#EEE2D0' }],
  },
  {
    featureType: 'poi.park',
    elementType: 'geometry',
    stylers: [{ color: '#DDE2C9' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry.fill',
    stylers: [{ color: lightColors.surface }],
  },
  {
    featureType: 'road',
    elementType: 'geometry.stroke',
    stylers: [{ color: lightColors.border }],
  },
  {
    featureType: 'road',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#7A6E63' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry.fill',
    stylers: [{ color: '#F2D6B0' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#DDBE94' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'labels.icon',
    stylers: [{ saturation: -60 }, { lightness: 15 }],
  },
  {
    featureType: 'transit.line',
    elementType: 'geometry',
    stylers: [{ color: '#E0CFB8' }],
  },
  {
    featureType: 'water',
    elementType: 'geometry',
    stylers: [{ color: '#C8D6D8' }],
  },
  {
    featureType: 'water',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#4C666E' }],
  },
  ...HIDE_BUSINESSES,
];

type Props = {
  ref?: Ref<MapView>;
  initialRegion: Region;
  onRegionChangeComplete?: (region: Region) => void;
  onPress?: () => void;
  /** Shows the round "centre on me" button; it calls this. */
  onLocate?: () => void;
  locating?: boolean;
  /** Room kept clear at the map's edges (under floating cards), so "centre" means the visible middle. */
  padding?: EdgePadding;
  /** Where the locate button sits, from the top right. */
  locateTop?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  overlay?: ReactNode;
  accessibilityLabel: string;
};

/** The locate button's size; overlays line up beside and below it. */
export const MAP_CONTROL_SIZE = 44;

/** A map in the app's colours, with the user's blue dot and an optional locate button. */
export function ThemedMap({
  ref,
  initialRegion,
  onRegionChangeComplete,
  onPress,
  onLocate,
  locating,
  padding,
  locateTop = 12,
  style,
  children,
  overlay,
  accessibilityLabel,
}: Props) {
  const { colors, scheme } = useTheme();
  const [region, setRegion] = useState(initialRegion);
  const [size, setSize] = useState<MapSize | null>(null);
  const pressListeners = useRef(new Set<() => void>());

  // The caller's ref and our own both point at the MapView.
  const map = useRef<MapView | null>(null);
  const setMap = useCallback(
    (instance: MapView | null) => {
      map.current = instance;
      if (typeof ref === 'function') ref(instance);
      else if (ref) ref.current = instance;
    },
    [ref],
  );

  const animateToRegion = useCallback((r: Region, durationMs: number) => map.current?.animateToRegion(r, durationMs), []);
  const onMapPress = useCallback((listener: () => void) => {
    pressListeners.current.add(listener);
    return () => {
      pressListeners.current.delete(listener);
    };
  }, []);
  const viewport = useMemo<MapViewport>(
    () => ({ region, size, animateToRegion, onMapPress }),
    [region, size, animateToRegion, onMapPress],
  );

  return (
    <View
      style={[styles.wrap, { backgroundColor: colors.surfaceRaised }, style]}
      onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
      <MapView
        ref={setMap}
        style={StyleSheet.absoluteFill}
        initialRegion={initialRegion}
        onRegionChangeComplete={(r) => {
          setRegion(r);
          onRegionChangeComplete?.(r);
        }}
        onPress={() => {
          pressListeners.current.forEach((listener) => listener());
          onPress?.();
        }}
        mapPadding={padding}
        showsUserLocation
        showsMyLocationButton={false}
        showsPointsOfInterests={false}
        showsCompass={false}
        toolbarEnabled={false}
        rotateEnabled={false}
        pitchEnabled={false}
        moveOnMarkerPress={false}
        userInterfaceStyle={scheme}
        customMapStyle={scheme === 'dark' ? DARK_STYLE : LIGHT_STYLE}
        accessibilityLabel={accessibilityLabel}>
        <MapViewportContext.Provider value={viewport}>{children}</MapViewportContext.Provider>
      </MapView>
      {overlay}
      {onLocate && (
        <Pressable
          onPress={onLocate}
          disabled={locating}
          hitSlop={4}
          accessibilityRole="button"
          accessibilityLabel="Show places near my location"
          style={({ pressed }) => [
            styles.locate,
            {
              top: locateTop,
              backgroundColor: pressed ? colors.surfaceRaised : colors.surface,
              borderColor: colors.border,
            },
          ]}>
          {locating ? (
            <ActivityIndicator size="small" color={colors.accentText} />
          ) : (
            <Ionicons name="locate" size={20} color={colors.text} />
          )}
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden' },
  locate: {
    position: 'absolute',
    right: 12,
    width: MAP_CONTROL_SIZE,
    height: MAP_CONTROL_SIZE,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
});
