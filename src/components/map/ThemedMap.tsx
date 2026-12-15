import type { ReactNode, Ref } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import MapView, { type EdgePadding, type MapStyleElement } from 'react-native-maps';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';
import type { Region } from '@/utils/geo';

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
    stylers: [{ color: '#2a2725' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#1e1c1a' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry',
    stylers: [{ color: '#3a3532' }],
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
  return (
    <View style={[styles.wrap, { backgroundColor: colors.surfaceRaised }, style]}>
      <MapView
        ref={ref}
        style={StyleSheet.absoluteFill}
        initialRegion={initialRegion}
        onRegionChangeComplete={onRegionChangeComplete}
        onPress={onPress}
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
        customMapStyle={scheme === 'dark' ? DARK_STYLE : HIDE_BUSINESSES}
        accessibilityLabel={accessibilityLabel}>
        {children}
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
    width: 44,
    height: 44,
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
